import { PLACED_ORDER_FILTER_SQL_ALIASED } from "../order-filter.js";
import { SALES_ORDERS } from "../external/tables.js";
import { hasSales } from "../capabilities.js";
/**
 * The four stages that come from this module's OWN tables.
 *
 * Separated from the conversion CTE so the funnel can be asked on an installation with no `sales` module,
 * where `sales_orders` does not exist and the whole statement would error. Composed rather than duplicated:
 * two copies of this would drift, and a funnel that disagrees with itself depending on which modules are
 * installed is worse than either version.
 */
const FUNNEL_BASE_CTES = `
  with entered as (
    select id, subject_entity_id
      from marketing_campaign_runs
     where campaign_id = ? and tenant_id = ? and organization_id = ?
  ),
  sent as (
    select distinct s.run_id as id
      from marketing_message_sends s
     where s.campaign_id = ? and s.tenant_id = ? and s.organization_id = ?
       and s.status = 'sent'
       and s.run_id is not null
  ),
  opened as (
    select distinct e.run_id as id
      from marketing_message_send_events e
     where e.campaign_id = ? and e.tenant_id = ? and e.organization_id = ?
       and e.type = 'opened'
  ),
  clicked as (
    select distinct e.run_id as id
      from marketing_message_send_events e
     where e.campaign_id = ? and e.tenant_id = ? and e.organization_id = ?
       and e.type = 'clicked'
  )`;
const FUNNEL_BASE_COUNTS = `
    (select count(*) from entered)::int as entered,
    (select count(*) from sent)::int as sent,
    (select count(*) from opened)::int as opened,
    (select count(*) from clicked)::int as clicked`;
/**
 * A conversion is a click followed by an order inside the window — the SAME definition the revenue
 * attribution uses, keyed back to the run so the funnel counts people rather than orders.
 */
const FUNNEL_SQL = `${FUNNEL_BASE_CTES},
  converted as (
    select distinct e.run_id as id
      from marketing_message_send_events e
      join entered r on r.id = e.run_id
      join ${SALES_ORDERS} o
        on o.customer_entity_id = r.subject_entity_id
       and o.placed_at > e.occurred_at
       and o.placed_at <= e.occurred_at + make_interval(days => ?)
     where e.campaign_id = ? and e.tenant_id = ? and e.organization_id = ?
       and e.type = 'clicked'
       and r.subject_entity_id is not null
       and ${PLACED_ORDER_FILTER_SQL_ALIASED}
  )
  select
${FUNNEL_BASE_COUNTS},
    (select count(*) from converted)::int as converted
`;
/** The same funnel with the conversion stage left out, for an installation that has no `sales` module. */
const FUNNEL_SQL_WITHOUT_CONVERSIONS = `${FUNNEL_BASE_CTES}
  select
${FUNNEL_BASE_COUNTS},
    0::int as converted
`;
function ratio(numerator, denominator) {
    if (denominator <= 0)
        return null;
    return Math.round((numerator / denominator) * 10000) / 10000;
}
/**
 * Turns the five counts into stages with their drop-off.
 *
 * Pure, because the arithmetic is where the decisions are: what a rate over nobody means, and which
 * denominator each percentage uses. A reader of the screen needs both — "half of those who opened clicked" and
 * "a tenth of everyone who entered clicked" are different facts and operators quote whichever suits them.
 */
export function buildFunnelStages(counts, options) {
    const ordered = [
        ['entered', counts.entered],
        ['sent', counts.sent],
        ['opened', counts.opened],
        ['clicked', counts.clicked],
        // Dropped entirely when conversions cannot be seen, rather than reported as zero. Defaults to included,
        // so every existing caller keeps the funnel it had.
        ...(options?.hasConversionData === false
            ? []
            : [['converted', counts.converted]]),
    ];
    return ordered.map(([key, people], index) => {
        const previous = index === 0 ? null : ordered[index - 1][1];
        return {
            key,
            people,
            conversionFromPrevious: previous === null ? null : ratio(people, previous),
            shareOfEntered: index === 0 ? null : ratio(people, counts.entered),
        };
    });
}
export async function loadCampaignFunnel(em, campaignId, scope, options) {
    const { tenantId, organizationId } = scope;
    /**
     * The conversion CTE joins `sales_orders`, so the whole query is only askable where that table exists.
     *
     * Without it the funnel still has four honest stages — entered, sent, opened, clicked — all of which come
     * from this module's own tables. Only the fifth is withheld.
     */
    const hasConversionData = await hasSales(em);
    const rows = hasConversionData
        ? await em.getConnection().execute(FUNNEL_SQL, [
            campaignId, tenantId, organizationId,
            campaignId, tenantId, organizationId,
            campaignId, tenantId, organizationId,
            campaignId, tenantId, organizationId,
            options.conversionWindowDays,
            campaignId, tenantId, organizationId,
            tenantId, organizationId,
        ])
        : await em.getConnection().execute(FUNNEL_SQL_WITHOUT_CONVERSIONS, [
            campaignId, tenantId, organizationId,
            campaignId, tenantId, organizationId,
            campaignId, tenantId, organizationId,
            campaignId, tenantId, organizationId,
        ]);
    const counts = rows[0] ?? { entered: 0, sent: 0, opened: 0, clicked: 0, converted: 0 };
    return {
        stages: buildFunnelStages(counts, { hasConversionData }),
        // An untracked campaign delivers perfectly well and simply cannot report engagement; saying so is the
        // difference between "nobody opened this" and "we were not watching".
        hasEngagementData: counts.opened > 0 || counts.clicked > 0,
        hasConversionData,
    };
}
