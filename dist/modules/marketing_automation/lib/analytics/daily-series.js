import { PLACED_ORDER_FILTER_SQL_ALIASED } from "../order-filter.js";
import { SALES_ORDERS } from "../external/tables.js";
/**
 * Every day boundary is UTC, said explicitly.
 *
 * `date_trunc('day', ts)` on a `timestamptz` buckets in the SESSION's time zone, and so does casting one to
 * `date` — so the same campaign produced a different series on a server configured for Europe/Warsaw than on
 * one left at UTC, and the day spine and the buckets could disagree with each other on the same connection.
 * A message sent at 23:30 UTC counted as the next day in Warsaw, which is how a chart's first bar comes out
 * empty and nobody can say why.
 *
 * UTC rather than the tenant's zone deliberately: this series is a shape over time for one campaign, and the
 * module has no single tenant-level zone to use — the one it does know is the RECIPIENT's, which differs per
 * row and would make the buckets incomparable.
 */
const DAILY_SQL = `
  with days as (
    select generate_series(
             ((?::timestamptz) at time zone 'UTC')::date,
             ((?::timestamptz) at time zone 'UTC')::date,
             interval '1 day'
           )::date as day
  ),
  sends as (
    select (date_trunc('day', sent_at at time zone 'UTC'))::date as day, count(*)::int as total
      from marketing_message_sends
     where campaign_id = ? and tenant_id = ? and organization_id = ? and status = 'sent'
     group by 1
  ),
  opens as (
    select (date_trunc('day', occurred_at at time zone 'UTC'))::date as day, count(distinct run_id)::int as total
      from marketing_message_send_events
     where campaign_id = ? and tenant_id = ? and organization_id = ? and type = 'opened'
     group by 1
  ),
  clicks as (
    select (date_trunc('day', occurred_at at time zone 'UTC'))::date as day, count(distinct run_id)::int as total
      from marketing_message_send_events
     where campaign_id = ? and tenant_id = ? and organization_id = ? and type = 'clicked'
     group by 1
  )
  select to_char(days.day, 'YYYY-MM-DD') as date,
         coalesce(sends.total, 0)::int as sent,
         coalesce(opens.total, 0)::int as opened,
         coalesce(clicks.total, 0)::int as clicked
    from days
    left join sends on sends.day = days.day
    left join opens on opens.day = days.day
    left join clicks on clicks.day = days.day
   order by days.day asc
`;
/**
 * Conversions, bucketed on the day the order was placed.
 *
 * Appended only when the caller has already established that `sales_orders` exists. The join is the
 * same one the funnel uses, so the chart and the stage cannot disagree about who "converted".
 */
const CONVERTED_CTE = `
  converted as (
    select (date_trunc('day', o.placed_at at time zone 'UTC'))::date as day,
           count(distinct e.run_id)::int as total
      from marketing_message_send_events e
      join marketing_campaign_runs r on r.id = e.run_id
      join ${SALES_ORDERS} o
        on o.customer_entity_id = r.subject_entity_id
       and o.placed_at > e.occurred_at
       and o.placed_at <= e.occurred_at + make_interval(days => ?)
     where e.campaign_id = ? and e.tenant_id = ? and e.organization_id = ?
       and e.type = 'clicked'
       and r.subject_entity_id is not null
       and ${PLACED_ORDER_FILTER_SQL_ALIASED}
     group by 1
  )`;
function seriesSql(includeConverted) {
    if (!includeConverted)
        return DAILY_SQL;
    const withConverted = DAILY_SQL
        .replace('  clicks as (', `${CONVERTED_CTE.trim()},\n  clicks as (`)
        .replace('coalesce(clicks.total, 0)::int as clicked', 'coalesce(clicks.total, 0)::int as clicked,\n         coalesce(converted.total, 0)::int as converted')
        .replace('left join clicks on clicks.day = days.day', 'left join clicks on clicks.day = days.day\n    left join converted on converted.day = days.day');
    return withConverted;
}
export async function loadDailySeries(em, campaignId, scope, window, 
/**
 * Pass `conversionWindowDays` only when `sales` is installed. Omitting it leaves the series as
 * sent/opened/clicked, which is what every caller before conversions asked for.
 */
options) {
    const includeConverted = typeof options?.conversionWindowDays === 'number';
    const params = [
        window.from, window.to,
        campaignId, scope.tenantId, scope.organizationId,
        campaignId, scope.tenantId, scope.organizationId,
        campaignId, scope.tenantId, scope.organizationId,
    ];
    if (includeConverted) {
        // The converted CTE is interpolated ahead of `clicks`, and its placeholders sit in that
        // position in the statement — window, then campaign scope, then the order's own tenant scope.
        params.splice(8, 0, options.conversionWindowDays, campaignId, scope.tenantId, scope.organizationId, scope.tenantId, scope.organizationId);
    }
    const rows = await em.getConnection().execute(seriesSql(includeConverted), params);
    return trimLeadingSilence(rows.map((row) => {
        const point = {
            date: row.date,
            sent: row.sent ?? 0,
            opened: row.opened ?? 0,
            clicked: row.clicked ?? 0,
        };
        if (includeConverted)
            point.converted = row.converted ?? 0;
        return point;
    }));
}
/** One day of flat line before the first activity, so the rise reads as a rise rather than as the y-axis. */
const LEAD_IN_DAYS = 1;
/**
 * Drops the run of empty days BEFORE anything happened.
 *
 * The window is ninety days because that is the period an author may ask about, and the SQL fills every day
 * in it so a gap in the middle stays visible — a campaign that went quiet for a fortnight should look quiet
 * for a fortnight. But a campaign that started last Tuesday has eighty-nine days of nothing in front of it,
 * and a chart that is ninety-eight per cent empty space with a spike jammed against the right edge tells
 * nobody anything. It reads as a broken chart, which is the opposite of what it is.
 *
 * Only the LEADING silence goes. Gaps after the first activity are data — they are the weeks nobody was
 * messaged — and trimming those would flatter the campaign by hiding them.
 */
export function trimLeadingSilence(points) {
    const firstActive = points.findIndex((point) => point.sent > 0 || point.opened > 0 || point.clicked > 0 || (point.converted ?? 0) > 0);
    // Nothing ever happened: the screen hides the chart entirely rather than drawing a flat line at zero.
    if (firstActive === -1)
        return [];
    return points.slice(Math.max(0, firstActive - LEAD_IN_DAYS));
}
