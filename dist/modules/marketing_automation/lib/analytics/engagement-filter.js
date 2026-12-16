/**
 * `sql` is written against a query that aliases `marketing_campaign_runs` as `r` — it correlates on `r.id`,
 * `r.tenant_id` and `r.organization_id`, so the caller MUST use that alias. `params` are the `?` placeholders
 * in encounter order, to be spliced into the caller's own parameter list at the point `sql` is spliced in.
 */
export function buildEngagementRunFilter(engagement, campaignId) {
    if (engagement === 'received') {
        return {
            sql: `exists (
        select 1 from marketing_message_sends s
         where s.run_id = r.id and s.tenant_id = r.tenant_id and s.organization_id = r.organization_id
           and s.campaign_id = ? and s.status = 'sent'
      )`,
            params: [campaignId],
        };
    }
    return {
        sql: `exists (
      select 1 from marketing_message_send_events e
       where e.run_id = r.id and e.tenant_id = r.tenant_id and e.organization_id = r.organization_id
         and e.campaign_id = ? and e.type = ?
    )`,
        params: [campaignId, engagement],
    };
}
