import type { PrivacyModuleDeclaration } from "@open-mercato/shared/modules/privacy";
export const privacy: PrivacyModuleDeclaration = {
    dataClasses: [
        {
            id: 'marketing_automation.contacts',
            subjectKinds: ['customers:person'],
            identifierKinds: ['person_id', 'email'],
            tables: [
                'marketing_consents',
                'marketing_consent_events',
                'marketing_contact_preferences',
                'marketing_customer_score_entries',
                'marketing_message_sends',
                'marketing_message_send_events',
                'marketing_product_watches',
                'marketing_referral_codes',
                'marketing_referral_redemptions',
                'marketing_survey_prompts',
                'marketing_subject_erasures',
                'marketing_inbound_requests',
                'marketing_email_index',
                'marketing_run_waits',
                'marketing_static_list_members',
            ],
            handler: 'marketingAutomationPrivacyHandler',
            eraseMode: 'delete',
            erasePhase: 'dependant',
            eraseOrder: 55,
            supportedEraseModes: ['anonymize', 'hard_delete'],
            capabilities: ['export', 'erase'],
        },
    ],
    exemptTables: {
        marketing_brand_kits: {
            reason: 'Per-organization brand colors and footer copy; no customer data.',
        },
        marketing_email_templates: {
            reason: 'Authored email documents; no personal data.',
        },
        marketing_campaigns: {
            reason: 'Authored marketing campaign definitions; no personal data.',
        },
        marketing_campaign_revisions: {
            reason: 'Versioned campaign definition snapshots; actor_id is a staff audit reference.',
        },
        marketing_campaign_runs: {
            reason: 'Operational campaign workflow run state; free-form trigger_context is encrypted and aged out.',
        },
        marketing_campaign_triggers: {
            reason: 'Campaign event and schedule trigger projections; no personal data.',
        },
        marketing_content_blocks: {
            reason: 'Reusable author-created HTML content blocks; no personal data.',
        },
        marketing_dispatch_dead_letters: {
            reason: 'Operational failed-dispatch queue bounded by age retention.',
        },
        marketing_inbound_hooks: {
            reason: 'Signed inbound webhook configurations; no personal data.',
        },
        marketing_job_runs: {
            reason: 'Background job execution counters; no personal data.',
        },
        marketing_score_rules: {
            reason: 'Lead-scoring rule expressions; no personal data.',
        },
        marketing_segment_snapshots: {
            reason: 'Daily aggregate segment size counts; no personal identifiers.',
        },
        marketing_segments: {
            reason: 'Reusable audience condition expressions; no personal data.',
        },
        marketing_value_boundaries: {
            reason: 'Aggregate RFM quintile cut points per organization; no personal identifiers.',
        },
        marketing_static_lists: {
            reason: 'Authored list names; member addresses live on marketing_static_list_members.',
        },
        marketing_forms: {
            reason: 'Authored form definitions; submissions are erased with the contact.',
        },
        marketing_form_submissions: {
            reason: 'Submission payloads are removed with the contact erasure handler when a contact id is known.',
        },
        marketing_doi_tokens: {
            reason: 'Hashed confirmation tokens. Raw tokens are never stored.',
        },
        marketing_email_suppressions: {
            reason: 'Hashed suppression keys, not a subject id.',
        },
        marketing_esp_events: {
            reason: 'Provider event ids for idempotence. Payloads are not stored.',
        },
    },
};
export default privacy;
