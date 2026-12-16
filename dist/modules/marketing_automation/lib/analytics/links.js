/** Enough to see the shape of engagement; past this a ranking stops being read. */
export const LINK_REPORT_LIMIT = 25;
/**
 * The share arithmetic, separated from the query.
 *
 * Pure because the decision worth testing is not the grouping — Postgres does that — but what a share means
 * when nobody clicked: null, never zero, for the same reason every other rate in this module is null over an
 * empty denominator.
 */
export function buildLinkReport(rows, clickers, limit = LINK_REPORT_LIMIT) {
    const ranked = rows.slice(0, limit).map((row) => ({
        url: row.url,
        people: row.people,
        clicks: row.clicks,
        shareOfClickers: clickers > 0 ? Math.round((row.people / clickers) * 10000) / 10000 : null,
        // De-duplicated and ordered here rather than in SQL, so the shape is the same whichever driver answers.
        // Canonical ids, so codepoint order rather than `localeCompare`: the guard for #3620 asks for an explicit
        // comparator, and a locale-dependent one would order step ids differently per server locale.
        stepIds: [...new Set(row.step_ids ?? [])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    }));
    return { links: ranked, clickers, truncated: rows.length > limit };
}
/**
 * One statement, asking for one row more than it will report.
 *
 * The extra row is how truncation is detected without a second count — the same trick the membership resolver
 * uses, and for the same reason: a `count(*)` over the grouping would double the work to answer a question the
 * ranking already contains.
 */
const LINK_SQL = `
  select
      e.link_url as url,
      count(distinct e.run_id)::int as people,
      count(*)::int as clicks,
      array_agg(distinct e.step_id) as step_ids
    from marketing_message_send_events e
   where e.campaign_id = ? and e.tenant_id = ? and e.organization_id = ?
     and e.type = 'clicked'
     and e.link_url is not null
   group by e.link_url
   order by people desc, clicks desc, url asc
   limit ?
`;
/** Distinct people who clicked anything, including clicks on links recorded before `link_url` was written. */
const CLICKERS_SQL = `
  select count(distinct e.run_id)::int as clickers
    from marketing_message_send_events e
   where e.campaign_id = ? and e.tenant_id = ? and e.organization_id = ?
     and e.type = 'clicked'
`;
export async function loadLinkReport(em, campaignId, scope, limit = LINK_REPORT_LIMIT) {
    const { tenantId, organizationId } = scope;
    const connection = em.getConnection();
    const [rows, clickerRows] = await Promise.all([
        connection.execute(LINK_SQL, [campaignId, tenantId, organizationId, limit + 1]),
        connection.execute(CLICKERS_SQL, [campaignId, tenantId, organizationId]),
    ]);
    return buildLinkReport(rows, clickerRows[0]?.clickers ?? 0, limit);
}
