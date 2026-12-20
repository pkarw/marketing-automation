import type { ModuleEncryptionMap } from "@open-mercato/shared/modules/encryption";
/**
 * Tenant encryption maps for free-text and address columns.
 *
 * `marketing_campaign_runs.context` stays plaintext: erasure finds a person's runs with
 * `context ->> 'subjectEntityId'`, which ciphertext cannot answer. Blind-index columns
 * (`normalized_email_hash`, `email_hash`, `email_hmac`, `token_hash`, `ip_hash`) stay
 * plaintext because they are used in WHERE / UNIQUE lookups.
 *
 * Non-PII tables are listed in `ENCRYPTION_NON_PII_TABLES` so coverage checks can prove
 * every module table is either mapped or explicitly excluded.
 */
export const defaultEncryptionMaps: ModuleEncryptionMap[] = [
    {
        entityId: 'marketing_automation:marketing_survey_prompt',
        fields: [{ field: 'comment' }],
    },
    {
        entityId: 'marketing_automation:marketing_campaign_run',
        fields: [{ field: 'trigger_context' }],
    },
    {
        entityId: 'marketing_automation:marketing_inbound_request',
        fields: [{ field: 'body' }],
    },
    {
        entityId: 'marketing_automation:marketing_static_list_member',
        fields: [{ field: 'email', hashField: 'normalized_email_hash', requireKeyedHash: true }],
    },
    {
        entityId: 'marketing_automation:marketing_form_submission',
        fields: [
            { field: 'email', hashField: 'normalized_email_hash', requireKeyedHash: true },
            { field: 'payload' },
            { field: 'user_agent' },
        ],
    },
    {
        entityId: 'marketing_automation:marketing_doi_token',
        fields: [{ field: 'email' }],
    },
    {
        entityId: 'marketing_automation:marketing_dispatch_dead_letter',
        fields: [{ field: 'payload' }, { field: 'error' }, { field: 'encrypted_replay_envelope' }],
    },
    {
        entityId: 'marketing_automation:marketing_portal_message',
        fields: [{ field: 'title' }, { field: 'body' }, { field: 'cta_url' }],
    },
    {
        entityId: 'marketing_automation:marketing_approval_comment',
        fields: [{ field: 'body' }],
    },
    {
        entityId: 'marketing_automation:marketing_sales_reply_pause',
        fields: [{ field: 'message_url' }, { field: 'explain' }],
    },
    {
        entityId: 'marketing_automation:marketing_quiz_session',
        fields: [
            { field: 'email', hashField: 'normalized_email_hash', requireKeyedHash: true },
            { field: 'answers' },
            { field: 'result' },
        ],
    },
    {
        entityId: 'marketing_automation:marketing_loyalty_ledger',
        fields: [{ field: 'reason' }],
    },
    {
        entityId: 'marketing_automation:marketing_gdpr_audit_export',
        fields: [{ field: 'payload' }],
    },
    {
        entityId: 'marketing_automation:marketing_ad_sync_connection',
        fields: [{ field: 'webhook_secret' }, { field: 'last_error' }],
    },
    {
        entityId: 'marketing_automation:marketing_channel_provider_config',
        fields: [{ field: 'api_key' }, { field: 'webhook_secret' }, { field: 'smtp_password' }, { field: 'last_error' }],
    },
    {
        entityId: 'marketing_automation:marketing_ecosystem_connector_config',
        fields: [{ field: 'webhook_url' }, { field: 'bot_token' }, { field: 'hmac_secret' }, { field: 'inbound_token' }, { field: 'last_error' }],
    },
    {
        entityId: 'marketing_automation:marketing_analytics_utm_config',
        fields: [{ field: 'ga4_api_secret' }, { field: 'posthog_api_key' }],
    },
    {
        entityId: 'marketing_automation:marketing_ecosystem_delivery',
        fields: [{ field: 'response_body' }, { field: 'error' }],
    },
    {
        entityId: 'marketing_automation:marketing_esp_webhook_log',
        fields: [{ field: 'redacted_payload' }],
    },
    {
        entityId: 'marketing_automation:marketing_migration_item',
        fields: [
            { field: 'source_email', hashField: 'email_hash', requireKeyedHash: true },
            { field: 'source_phone', hashField: 'phone_hash', requireKeyedHash: true },
            { field: 'raw_source_payload' },
        ],
    },
    {
        entityId: 'marketing_automation:marketing_shadow_run_entry',
        fields: [
            { field: 'recipient_email', hashField: 'email_hash', requireKeyedHash: true },
            { field: 'rendered_preview_json' },
        ],
    },
    {
        entityId: 'marketing_automation:marketing_push_subscription',
        fields: [
            { field: 'endpoint', hashField: 'endpoint_hash', requireKeyedHash: true },
            { field: 'p256dh' },
            { field: 'auth' },
            { field: 'contact_email', hashField: 'email_hash', requireKeyedHash: true },
            { field: 'subscription_raw_json' },
        ],
    },
];
export const ENCRYPTION_NON_PII_TABLES: Record<string, string> = {
    marketing_campaigns: 'Authored campaign definitions; no customer free text.',
    marketing_campaign_triggers: 'Trigger projections of ids, event names and schedules.',
    marketing_message_sends: 'UUID, enum, status and timestamps only.',
    marketing_message_send_events: 'Delivery events keyed to the send; no stored address.',
    marketing_customer_score_entries: 'Score ledger of ids, points and enum sources.',
    marketing_consents: 'Consent state keyed to a subject UUID.',
    marketing_consent_events: 'Consent history keyed to a subject UUID.',
    marketing_content_blocks: 'Author-created HTML blocks, not customer data.',
    marketing_inbound_hooks: 'Hook configuration; the signing token is derived at request time.',
    marketing_campaign_revisions: 'Staff audit snapshots of authored definitions.',
    marketing_job_runs: 'Background job counters.',
    marketing_referral_codes: 'Referral codes and subject UUIDs.',
    marketing_referral_redemptions: 'Referral graph of UUIDs and order ids.',
    marketing_segments: 'Audience expressions authored by staff.',
    marketing_segment_snapshots: 'Daily aggregate segment sizes.',
    marketing_product_watches: 'SKU watches keyed to a subject UUID.',
    marketing_contact_preferences: 'Numeric caps, locale codes and topic ids.',
    marketing_value_boundaries: 'Aggregate RFM cut points.',
    marketing_score_rules: 'Scoring rule expressions.',
    marketing_subject_erasures: 'Erasure tombstones keyed to a subject UUID.',
    marketing_email_index: 'Keyed HMAC blind index; must stay queryable.',
    marketing_brand_kits: 'Brand configuration.',
    marketing_run_waits: 'Wait-state ids and timestamps.',
    marketing_email_templates: 'Authored email documents.',
    marketing_static_lists: 'List names and counters.',
    marketing_forms: 'Authored form definitions.',
    marketing_email_suppressions: 'Lookup hash, reason and source; hashForLookup writes the hash.',
    marketing_esp_events: 'Provider event ids for idempotence.',
    marketing_rfm_snapshots: 'RFM group labels keyed to a subject UUID.',
    marketing_issued_coupons: 'Coupon codes and order ids.',
    marketing_staff_push_throttles: 'Staff user id, contact id and counters.',
    marketing_holdout_groups: 'Experiment configuration.',
    marketing_holdout_assignments: 'Subject UUID and treated/holdout bucket.',
    marketing_campaign_approvals: 'Approval workflow ids and staff actor ids.',
    marketing_predictive_daily_snapshots: 'Organization-level daily aggregates.',
    marketing_quiz_configs: 'Authored quiz and popup definitions.',
    marketing_loyalty_configs: 'Loyalty program configuration.',
    marketing_loyalty_tiers: 'VIP tier thresholds.',
    marketing_loyalty_rewards: 'Reward catalog names and promotion ids.',
    marketing_loyalty_accounts: 'Point balances keyed to a subject UUID.',
    marketing_loyalty_redemptions: 'Coupon codes and point costs.',
    marketing_growth_recommendations: 'Organization-level anomaly briefings.',
    marketing_fatigue_policies: 'Frequency governance configuration.',
    marketing_fatigue_decisions: 'Cap decisions keyed to a subject UUID.',
    marketing_invoice_guard_policies: 'Invoice guard configuration.',
    marketing_invoice_guard_states: 'Overdue flags keyed to a subject UUID.',
    marketing_bandit_states: 'Aggregate Thompson Sampling weights.',
    marketing_bandit_weight_logs: 'Aggregate weight reallocation history.',
    marketing_domain_warmup_plans: 'Warmup configuration and channel labels.',
    marketing_domain_warmup_daily_logs: 'Daily warmup counters.',
    marketing_sunset_policies: 'Sunset policy configuration.',
    marketing_sunset_states: 'Sunset progress keyed to a subject UUID.',
    marketing_ad_sync_rules: 'Audience sync rule configuration.',
    marketing_ad_sync_memberships: 'SHA-256 identifier hashes used for delta sync.',
    marketing_ad_sync_runs: 'Delta-sync run counters.',
    marketing_sdk_extension_overrides: 'Administrator enablement flags for SDK extensions.',
    marketing_idempotency_keys: 'Exactly-once send and event keys; UUIDs and counters only.',
    marketing_template_revisions: 'Staff audit snapshots of authored templates.',
    marketing_migration_runs: 'Operational migration metadata; API keys stay in the integrations credential store.',
    marketing_journey_versions: 'Immutable journey graph revisions and canary weights; no recipient PII.',
    marketing_sender_pools: 'Sender-pool routing, BIMI/VMC status and aggregated reputation; credential refs are opaque ids.',
    marketing_circuit_breaker_events: 'Aggregated bounce and complaint statistics; no recipient addresses.',
    marketing_playbook_installs: 'Playbook install metadata; manifests hold artifact ids only.',
    marketing_whatsapp_templates: 'Meta HSM template configuration; no recipient personal data.',
    marketing_sla_snapshots: 'Aggregated latency, queue depth and AIMD state; no personal data.',
};
export default defaultEncryptionMaps;
