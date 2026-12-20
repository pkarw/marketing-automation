import type { DataExitModuleDeclaration } from "@open-mercato/shared/modules/data-exit";
function collectLeafPaths(value: unknown, prefix = ''): string[] {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        return prefix ? [prefix] : [];
    }
    const keys = Object.keys(value as Record<string, unknown>);
    if (keys.length === 0)
        return prefix ? [prefix] : [];
    const out: string[] = [];
    for (const key of keys) {
        const next = prefix ? `${prefix}.${key}` : key;
        out.push(...collectLeafPaths((value as Record<string, unknown>)[key], next));
    }
    return out;
}
async function resolveRowNestedPaths(ctx: {
    row: Record<string, unknown>;
}) {
    const allowNestedPaths: Record<string, string[]> = {};
    for (const [column, value] of Object.entries(ctx.row)) {
        if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
            allowNestedPaths[column] = collectLeafPaths(value);
        }
    }
    return { allowNestedPaths };
}
export const dataExit: DataExitModuleDeclaration = {
    denyFields: {
        'marketing_automation:marketing_campaign_run': ['trigger_context', 'claim_token'],
        'marketing_automation:marketing_dispatch_dead_letter': ['payload', 'error', 'encrypted_replay_envelope'],
        'marketing_automation:marketing_esp_webhook_log': ['redacted_payload'],
        'marketing_automation:marketing_inbound_hook': ['signing_secret'],
        'marketing_automation:marketing_inbound_request': ['body'],
        'marketing_automation:marketing_email_index': ['email_hmac'],
        'marketing_automation:marketing_static_list_member': ['normalized_email_hash'],
        'marketing_automation:marketing_form_submission': ['normalized_email_hash', 'ip_hash'],
        'marketing_automation:marketing_doi_token': ['token_hash'],
        'marketing_automation:marketing_email_suppression': ['email_hash'],
        'marketing_automation:marketing_quiz_session': ['normalized_email_hash'],
        'marketing_automation:marketing_ad_sync_membership': ['identifier_hash'],
        'marketing_automation:marketing_ad_sync_connection': ['webhook_secret'],
        'marketing_automation:marketing_channel_provider_config': ['api_key', 'webhook_secret', 'smtp_password'],
        'marketing_automation:marketing_ecosystem_connector_config': ['webhook_url', 'bot_token', 'hmac_secret', 'inbound_token', 'inbound_token_hash'],
        'marketing_automation:marketing_analytics_utm_config': ['ga4_api_secret', 'posthog_api_key'],
        'marketing_automation:marketing_ecosystem_delivery': ['response_body'],
        'marketing_automation:marketing_migration_run': ['source_connection_ref', 'raw_archive_storage_key'],
        'marketing_automation:marketing_migration_item': ['raw_source_payload', 'email_hash', 'phone_hash'],
        'marketing_automation:marketing_shadow_run_entry': ['email_hash', 'rendered_preview_json'],
        'marketing_automation:marketing_sender_pool': ['postmaster_credential_ref', 'snds_credential_ref'],
        'marketing_automation:marketing_playbook_install': ['internal_manifest_checksum'],
        'marketing_automation:marketing_push_subscription': ['endpoint', 'p256dh', 'auth', 'subscription_raw_json'],
        'marketing_automation:marketing_whatsapp_template': ['meta_waba_internal_ref'],
        'marketing_automation:marketing_sla_snapshot': ['worker_host_internal'],
    },
    exclude: {
        'marketing_automation:marketing_email_index': { reason: 'Derived HMAC blind index; not part of a tenant offboarding package.' },
        'marketing_automation:marketing_run_wait': { reason: 'Ephemeral wait-state for in-flight runs.' },
        'marketing_automation:marketing_doi_token': { reason: 'One-time confirmation tokens.' },
        'marketing_automation:marketing_job_run': { reason: 'Operational job counters.' },
        'marketing_automation:marketing_esp_event': { reason: 'Provider idempotence keys.' },
        'marketing_automation:marketing_staff_push_throttle': { reason: 'Ephemeral staff notification throttles.' },
        'marketing_automation:marketing_dispatch_dead_letter': { reason: 'Operational failed-dispatch queue with encrypted payloads.' },
        'marketing_automation:marketing_esp_webhook_log': { reason: 'ESP webhook diagnostic ring buffer with redacted payloads.' },
        'marketing_automation:marketing_idempotency_key': { reason: 'Exactly-once operational keys; not part of a tenant offboarding package.' },
        'marketing_automation:marketing_migration_item': { reason: 'Temporary encrypted migration ledger; excluded from standard offboarding.' },
        'marketing_automation:marketing_shadow_run_entry': { reason: 'Ephemeral shadow-run decision logs; excluded from standard offboarding.' },
    },
    gdprReturn: {
        entities: {
            'marketing_automation:marketing_campaign': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'name', 'description', 'breaker_reset_at', 'breaker_tripped_at', 'is_enabled', 'mode', 'origin', 'reviewed_at', 'created_at', 'updated_at', 'deleted_at', 'sales_channel_id'],
                dynamicNestedColumns: ['definition', 'broadcast_config'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_campaign_trigger': {
                allowFields: ['id', 'campaign_id', 'organization_id', 'tenant_id', 'kind', 'event_id', 'schedule_value', 'reentry_after_days', 'sweep_source', 'last_swept_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['sweep_params'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_campaign_run': {
                allowFields: ['id', 'campaign_id', 'organization_id', 'tenant_id', 'subject_entity_id', 'trigger_event_id', 'occurrence_key', 'current_step_index', 'current_step_id', 'step_log', 'status', 'resume_at', 'claimed_at', 'attempts', 'last_error', 'next_retry_at', 'started_at', 'completed_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['variant_choices', 'context'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_dispatch_dead_letter': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'source', 'event_id', 'campaign_id', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['payload'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
                allowNestedPaths: {
                    payload: ['email', 'firstName', 'lastName', 'phone', 'company', 'consent'],
                },
            },
            'marketing_automation:marketing_message_send': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'campaign_id', 'run_id', 'step_id', 'subject_entity_id', 'channel', 'status', 'suppression_reason', 'sent_at', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_message_send_event': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'campaign_id', 'run_id', 'step_id', 'send_id', 'type', 'link_url', 'occurred_at', 'created_at'],
            },
            'marketing_automation:marketing_customer_score_entry': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'subject_entity_id', 'points', 'reason', 'source', 'campaign_id', 'run_id', 'step_id', 'rule_sequence', 'occurred_at', 'created_at'],
            },
            'marketing_automation:marketing_consent': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'subject_entity_id', 'channel', 'state', 'reason', 'source', 'sales_channel_id', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_consent_event': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'subject_entity_id', 'channel', 'state', 'reason', 'source', 'campaign_id', 'occurred_at'],
            },
            'marketing_automation:marketing_survey_prompt': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'subject_entity_id', 'campaign_id', 'run_id', 'step_id', 'question', 'score', 'comment', 'asked_at', 'sent_at', 'answered_at'],
            },
            'marketing_automation:marketing_content_block': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'key', 'name', 'html', 'created_at', 'updated_at', 'deleted_at'],
            },
            'marketing_automation:marketing_inbound_hook': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'campaign_id', 'name', 'revoked_at', 'received_count', 'last_received_at', 'last_outcome', 'created_at', 'updated_at', 'deleted_at'],
            },
            'marketing_automation:marketing_campaign_revision': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'campaign_id', 'version', 'name', 'actor_id', 'note', 'origin', 'reviewed_at', 'created_at'],
                dynamicNestedColumns: ['definition', 'triggers'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_job_run': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'kind', 'campaign_id', 'started_at', 'finished_at', 'status', 'error'],
                dynamicNestedColumns: ['counters'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_inbound_request': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'hook_id', 'subject_entity_id', 'outcome', 'body_bytes', 'received_at'],
                dynamicNestedColumns: ['body'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_referral_code': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'referrer_entity_id', 'code', 'created_at', 'updated_at', 'deleted_at'],
            },
            'marketing_automation:marketing_referral_redemption': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'code_id', 'referrer_entity_id', 'referred_entity_id', 'status', 'order_id', 'order_total', 'converted_at', 'reward_status', 'referred_coupon_code', 'referrer_coupon_code', 'fraud_reason', 'hold_until', 'created_at'],
            },
            'marketing_automation:marketing_segment': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'slug', 'name', 'description', 'origin', 'reviewed_at', 'created_at', 'updated_at', 'deleted_at'],
                dynamicNestedColumns: ['expression'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_segment_snapshot': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'segment_id', 'day', 'size', 'qualifier', 'taken_at'],
            },
            'marketing_automation:marketing_product_watch': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'subject_entity_id', 'sku', 'watch_kind', 'warehouse_id', 'catalog_product_id', 'catalog_variant_id', 'batch_status', 'currency_code', 'watched_price_gross', 'notified_at', 'last_scanned_at', 'notified_count', 'created_at', 'updated_at', 'deleted_at'],
            },
            'marketing_automation:marketing_contact_preference': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'subject_entity_id', 'max_per_week', 'paused_until', 'locale', 'source', 'created_at', 'updated_at', 'consent_portal', 'snoozed_until', 'preferred_locale', 'subscribed_topic_list_ids', 'sales_channel_id'],
            },
            'marketing_automation:marketing_value_boundaries': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'buyer_count', 'computed_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['boundaries'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_score_rule': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'name', 'description', 'points', 'is_enabled', 'created_at', 'updated_at', 'deleted_at'],
                dynamicNestedColumns: ['expression'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_subject_erasure': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'subject_entity_id', 'erased_at'],
            },
            'marketing_automation:marketing_email_index': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'subject_entity_id', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_brand_kit': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['kit'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_run_wait': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'run_id', 'campaign_id', 'subject_entity_id', 'event_id', 'step_id', 'timeout_at', 'status', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_email_template': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'name', 'key', 'origin', 'reviewed_at', 'created_at', 'updated_at', 'deleted_at'],
                dynamicNestedColumns: ['document'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_static_list': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'name', 'description', 'source', 'member_count', 'origin', 'created_at', 'updated_at', 'deleted_at'],
            },
            'marketing_automation:marketing_static_list_member': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'list_id', 'contact_id', 'email', 'consent_status', 'consent_source', 'added_at'],
            },
            'marketing_automation:marketing_form': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'slug', 'title', 'description', 'fields', 'consent_text', 'double_opt_in_enabled', 'confirmation_email_subject', 'thank_you_message', 'redirect_url', 'static_list_id', 'trigger_journey_id', 'status', 'origin', 'reviewed_at', 'sales_channel_id', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['confirmation_email_document'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_form_submission': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'form_id', 'email', 'status', 'contact_id', 'user_agent', 'submitted_at', 'confirmed_at'],
                dynamicNestedColumns: ['payload'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
                allowNestedPaths: {
                    payload: ['email', 'firstName', 'lastName', 'phone', 'company', 'consent'],
                },
            },
            'marketing_automation:marketing_doi_token': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'submission_id', 'email', 'expires_at', 'consumed_at', 'created_at'],
            },
            'marketing_automation:marketing_email_suppression': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'reason', 'source', 'created_at'],
            },
            'marketing_automation:marketing_esp_event': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'provider', 'event_key', 'kind', 'created_at'],
            },
            'marketing_automation:marketing_rfm_snapshot': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'subject_entity_id', 'previous_group', 'current_group', 'changed_at'],
            },
            'marketing_automation:marketing_sales_reply_pause': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'run_id', 'campaign_id', 'subject_entity_id', 'conversation_id', 'message_id', 'channel_id', 'channel_type', 'message_url', 'paused_at', 'resume_at', 'reaction', 'explain', 'resumed_at'],
            },
            'marketing_automation:marketing_issued_coupon': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'campaign_id', 'run_id', 'contact_id', 'promotion_id', 'code', 'expires_at', 'redeemed_at', 'order_id', 'discount_amount', 'currency_code', 'created_at'],
            },
            'marketing_automation:marketing_portal_message': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'customer_id', 'campaign_id', 'run_id', 'placement', 'variant', 'title', 'body', 'cta_label', 'cta_url', 'coupon_code', 'priority', 'is_service_notice', 'expires_at', 'impressions', 'clicked_at', 'dismissed_at', 'created_at'],
            },
            'marketing_automation:marketing_staff_push_throttle': {
                allowFields: ['id', 'organization_id', 'tenant_id', 'user_id', 'contact_id', 'count', 'sent_at'],
            },
            'marketing_automation:marketing_holdout_group': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'scope', 'campaign_id', 'name', 'holdout_percent', 'status', 'starts_at', 'ends_at', 'auto_end', 'created_by', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_holdout_assignment': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'holdout_group_id', 'subject_id', 'bucket', 'assigned_at'],
            },
            'marketing_automation:marketing_campaign_approval': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'resource_type', 'resource_id', 'revision_id', 'status', 'submitted_by', 'submitted_at', 'reviewed_by', 'reviewed_at', 'workflow_task_id'],
                dynamicNestedColumns: ['guardrails_snapshot_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_approval_comment': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'approval_id', 'author_id', 'target_step_id', 'body', 'created_at'],
            },
            'marketing_automation:marketing_predictive_daily_snapshot': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'day', 'computed_at'],
                dynamicNestedColumns: ['payload'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
                allowNestedPaths: {
                    payload: ['email', 'firstName', 'lastName', 'phone', 'company', 'consent'],
                },
            },
            'marketing_automation:marketing_quiz_config': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'form_id', 'slug', 'title', 'template_key', 'presentation', 'status', 'capture_mode', 'crm_entity', 'overwrite_policy', 'journey_id', 'origin', 'reviewed_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['field_mappings', 'recommendation_rules', 'display_config', 'coupon_config'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_quiz_session': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'quiz_id', 'subject_entity_id', 'email', 'anonymous', 'consent_recorded', 'completed_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['answers', 'result'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_loyalty_config': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'status', 'expiry_months', 'remind_days_before_expiry', 'grace_period_days', 'protect_manual_tiers', 'qualification', 'qualification_window_months', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['currency_names', 'earn_rules', 'referral_config'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_loyalty_tier': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'config_id', 'key', 'name', 'threshold', 'points_multiplier', 'customer_group_id', 'sort_order', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_loyalty_reward': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'config_id', 'name', 'points_cost', 'promotion_id', 'validity_days', 'status', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_loyalty_account': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'subject_entity_id', 'available_points', 'pending_points', 'lifetime_points', 'tier_key', 'tier_locked_manual', 'tier_at_risk_until', 'qualifying_spend', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_loyalty_ledger': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'account_id', 'subject_entity_id', 'delta', 'balance_after', 'kind', 'status', 'reason', 'order_id', 'actor_user_id', 'available_at', 'expires_at', 'created_at'],
            },
            'marketing_automation:marketing_loyalty_redemption': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'account_id', 'subject_entity_id', 'reward_id', 'points_spent', 'coupon_code', 'status', 'expires_at', 'created_at'],
            },
            'marketing_automation:marketing_growth_recommendation': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'kind', 'priority', 'title', 'estimated_impact', 'status', 'snoozed_until', 'detected_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['evidence', 'plan', 'draft_ids'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_fatigue_policy': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'enabled', 'scope', 'max_24h', 'max_7d', 'max_30d', 'allow_high_priority_overflow', 'on_limit', 'max_defer_hours', 'respect_quiet_hours', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['channel_caps'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_fatigue_decision': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'subject_entity_id', 'campaign_id', 'run_id', 'channel', 'priority', 'action', 'reason', 'deferred_until', 'created_at'],
            },
            'marketing_automation:marketing_invoice_guard_policy': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'enabled', 'grace_days', 'min_amount', 'entity_scope', 'action', 'allow_quote_followup', 'last_swept_at', 'last_sweep_customers', 'skipped_unlinked_invoices', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_invoice_guard_state': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'subject_entity_id', 'company_entity_id', 'sales_channel_id', 'active', 'overdue_invoice_count', 'total_overdue_base_amount', 'last_swept_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['invoice_summary'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_bandit_state': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'campaign_id', 'step_id', 'goal', 'exploration_floor', 'min_sample_size', 'min_conversions', 'locked_winner', 'cold_start', 'last_recalculated_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['weights', 'stats'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_bandit_weight_log': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'campaign_id', 'step_id', 'created_at'],
                dynamicNestedColumns: ['previous_weights', 'next_weights', 'stats'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_domain_warmup_plan': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'communication_channel_id', 'channel_label', 'status', 'day_index', 'start_per_day', 'target_per_day', 'profile', 'custom_rate', 'bounce_brake', 'spam_brake', 'prioritize_engaged', 'brake_reason', 'paused_at', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_domain_warmup_daily_log': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'plan_id', 'day', 'daily_limit', 'sent', 'hard_bounces', 'complaints', 'queued', 'created_at'],
            },
            'marketing_automation:marketing_sunset_policy': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'enabled', 'inactive_days', 'min_campaigns', 'ignore_apple_mpp', 'exclude_recent_buyers_days', 'exclude_vip', 'exclude_open_deal', 'winback_campaign_id', 'winback_days', 'after_winback', 'last_preview_count', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_sunset_state': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'subject_entity_id', 'status', 'winback_started_at', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_gdpr_audit_export': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'scope_kind', 'subject_entity_id', 'period_from', 'period_to', 'format', 'file_sha256', 'generated_by', 'created_at'],
                dynamicNestedColumns: ['payload'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_ad_sync_connection': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'platform', 'status', 'account_label', 'account_external_id', 'token_expires_at', 'last_error', 'webhook_url', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_ad_sync_rule': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'segment_id', 'static_list_id', 'holdout_group_id', 'platform', 'mode', 'audience_external_id', 'audience_label', 'status', 'exclude_recent_buyers', 'exclude_recent_buyer_days', 'exclude_holdout', 'exclude_debtors', 'frequency', 'last_run_at', 'last_match_rate', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_ad_sync_membership': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'rule_id', 'subject_entity_id', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_ad_sync_run': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'rule_id', 'status', 'added_count', 'removed_count', 'filtered_count', 'match_rate', 'error', 'created_at'],
            },
            'marketing_automation:marketing_channel_provider_config': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'channel_type', 'provider_key', 'status', 'is_default', 'dns_last_checked_at', 'credential_ref_id', 'key_mask', 'adapter_source', 'last_health_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['sender_config_json', 'dns_status_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_ecosystem_connector_config': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'connector_type', 'status', 'paused', 'credential_ref_id', 'secret_mask', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['channel_meta_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_analytics_utm_config': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'utm_enabled', 'preserve_manual_utm', 'ga4_enabled', 'posthog_enabled', 'ga4_measurement_id', 'posthog_region', 'posthog_host', 'ga4_secret_mask', 'posthog_key_mask', 'ga4_sent_24h', 'posthog_sent_24h', 'ga4_errors_24h', 'posthog_errors_24h', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['utm_channels_json', 'utm_template_json', 'events_json', 'credential_ref_ids_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_ecosystem_delivery': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'connector_id', 'event_key', 'event_label', 'target_host', 'http_status', 'duration_ms', 'attempts', 'signature_preview', 'error', 'created_at'],
            },
            'marketing_automation:marketing_sdk_extension_override': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'extension_id', 'enabled', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_idempotency_key': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'idempotency_key', 'kind', 'campaign_id', 'run_id', 'step_id', 'subject_entity_id', 'blocked_count', 'last_blocked_at', 'last_block_reason', 'expires_at', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_esp_webhook_log': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'provider', 'hmac_status', 'resolved_brand_id', 'event_type', 'http_status', 'raw_error_code', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_template_revision': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'template_id', 'template_kind', 'version_number', 'change_summary', 'created_by', 'restored_from_version', 'created_at'],
                dynamicNestedColumns: ['snapshot_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_migration_run': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'provider', 'connection_mode', 'status', 'sales_channel_id', 'created_by_user_id', 'include_contacts', 'include_lists', 'include_templates', 'conflict_policy', 'missing_consent_policy', 'stop_requested', 'completed_at', 'rolled_back_at', 'credentials_erased_at', 'archive_deleted_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['progress_json', 'summary_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_migration_item': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'migration_run_id', 'phase', 'person_id', 'created_record_id', 'conflict_kind', 'decision', 'status', 'error_code', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_journey_version': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'campaign_id', 'version_number', 'status', 'canary_percent', 'shadow_enabled', 'change_summary', 'created_by', 'published_at', 'archived_at', 'created_at'],
                dynamicNestedColumns: ['definition_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_shadow_run_entry': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'campaign_id', 'journey_version_id', 'person_id', 'step_id', 'channel', 'planned_send_at', 'decision', 'reason_code', 'created_at'],
            },
            'marketing_automation:marketing_sender_pool': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'name', 'pool_type', 'communication_channel_id', 'fallback_channel_id', 'sending_domain', 'bimi_status', 'vmc_status', 'vmc_expires_at', 'postmaster_reputation', 'snds_status', 'reputation_synced_at', 'circuit_status', 'circuit_mode', 'hard_bounce_threshold', 'complaint_threshold', 'window_minutes', 'min_attempts', 'soft_resume_until', 'tripped_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['sales_channel_ids_json', 'campaign_categories_json', 'spam_rate_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_circuit_breaker_event': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sender_pool_id', 'event_kind', 'hard_bounce_rate', 'complaint_rate', 'attempts', 'sample_error_summary', 'operator_note', 'created_by', 'created_at'],
                dynamicNestedColumns: ['top_triggers_json', 'paused_campaign_ids_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_playbook_install': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'playbook_id', 'playbook_version', 'source_kind', 'status', 'sales_channel_id', 'installed_by_user_id', 'uninstalled_at', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['artifact_manifest_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_push_subscription': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'customer_id', 'sales_channel_id', 'channel_status', 'user_agent_family', 'browser_family', 'device_class', 'opted_in_at', 'last_seen_at', 'pruned_at', 'created_at', 'updated_at'],
            },
            'marketing_automation:marketing_whatsapp_template': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'sales_channel_id', 'name', 'language', 'category', 'status', 'rejection_reason', 'body_preview', 'created_at', 'updated_at'],
                dynamicNestedColumns: ['parameter_labels_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
            'marketing_automation:marketing_sla_snapshot': {
                allowFields: ['id', 'tenant_id', 'organization_id', 'channel', 'p50_ms', 'p95_ms', 'p99_ms', 'waiting', 'active', 'delayed', 'headroom_percent', 'aimd_state', 'aimd_rate_percent', 'lost_messages', 'queue_mode', 'captured_at', 'created_at'],
                dynamicNestedColumns: ['metrics_json'],
                resolveDynamicNestedPaths: resolveRowNestedPaths,
            },
        },
    },
};
export default dataExit;
