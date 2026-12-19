import { Migration } from "@mikro-orm/migrations";
/**
 * v0.9.0 tables: invoice guard, bandit, warmup, sunset, GDPR audit packs, paid ad sync.
 * Every table is tenant + organization scoped.
 */
export class Migration20261222120000_marketing_v090 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
      create table if not exists "marketing_invoice_guard_policies" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "enabled" boolean not null default false,
        "grace_days" int not null default 7,
        "min_amount" numeric not null default 100,
        "entity_scope" text not null default 'company_and_contacts',
        "action" text not null default 'pause_until_paid',
        "allow_quote_followup" boolean not null default false,
        "last_swept_at" timestamptz null,
        "last_sweep_customers" int not null default 0,
        "skipped_unlinked_invoices" int not null default 0,
        "last_sweep_error" text null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_invoice_guard_policies_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_invoice_guard_policies_scope_uq" on "marketing_invoice_guard_policies" ("tenant_id", "organization_id", coalesce("sales_channel_id", '00000000-0000-0000-0000-000000000000'));`);
        this.addSql(`
      create table if not exists "marketing_invoice_guard_states" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "subject_entity_id" uuid not null,
        "company_entity_id" uuid null,
        "sales_channel_id" uuid null,
        "active" boolean not null default false,
        "overdue_invoice_count" int not null default 0,
        "total_overdue_base_amount" numeric not null default 0,
        "invoice_summary" jsonb null,
        "last_swept_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_invoice_guard_states_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_invoice_guard_states_subject_uq" on "marketing_invoice_guard_states" ("tenant_id", "organization_id", "subject_entity_id");`);
        this.addSql(`create index if not exists "marketing_invoice_guard_states_active_idx" on "marketing_invoice_guard_states" ("tenant_id", "organization_id", "active");`);
        this.addSql(`
      create table if not exists "marketing_bandit_states" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "campaign_id" uuid not null,
        "step_id" text not null,
        "goal" text not null default 'net_revenue',
        "exploration_floor" numeric not null default 0.10,
        "min_sample_size" int not null default 100,
        "min_conversions" int not null default 15,
        "locked_winner" text null,
        "cold_start" boolean not null default true,
        "weights" jsonb not null default '{}'::jsonb,
        "stats" jsonb not null default '{}'::jsonb,
        "last_recalculated_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_bandit_states_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_bandit_states_step_uq" on "marketing_bandit_states" ("tenant_id", "organization_id", "campaign_id", "step_id");`);
        this.addSql(`
      create table if not exists "marketing_bandit_weight_logs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "campaign_id" uuid not null,
        "step_id" text not null,
        "previous_weights" jsonb not null default '{}'::jsonb,
        "next_weights" jsonb not null default '{}'::jsonb,
        "stats" jsonb not null default '{}'::jsonb,
        "created_at" timestamptz not null default now(),
        constraint "marketing_bandit_weight_logs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_bandit_weight_logs_step_idx" on "marketing_bandit_weight_logs" ("tenant_id", "organization_id", "campaign_id", "step_id", "created_at");`);
        this.addSql(`
      create table if not exists "marketing_domain_warmup_plans" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "communication_channel_id" uuid not null,
        "channel_label" text not null,
        "status" text not null default 'draft',
        "day_index" int not null default 0,
        "start_per_day" int not null default 200,
        "target_per_day" int not null default 20000,
        "profile" text not null default 'standard',
        "custom_rate" numeric null,
        "bounce_brake" numeric not null default 0.02,
        "spam_brake" numeric not null default 0.001,
        "prioritize_engaged" boolean not null default true,
        "brake_reason" text null,
        "paused_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_domain_warmup_plans_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_domain_warmup_plans_scope_idx" on "marketing_domain_warmup_plans" ("tenant_id", "organization_id", "status");`);
        this.addSql(`
      create table if not exists "marketing_domain_warmup_daily_logs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "plan_id" uuid not null,
        "day" date not null,
        "daily_limit" int not null,
        "sent" int not null default 0,
        "hard_bounces" int not null default 0,
        "complaints" int not null default 0,
        "queued" int not null default 0,
        "created_at" timestamptz not null default now(),
        constraint "marketing_domain_warmup_daily_logs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_domain_warmup_daily_logs_day_uq" on "marketing_domain_warmup_daily_logs" ("plan_id", "day");`);
        this.addSql(`
      create table if not exists "marketing_sunset_policies" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "enabled" boolean not null default false,
        "inactive_days" int not null default 120,
        "min_campaigns" int not null default 6,
        "ignore_apple_mpp" boolean not null default true,
        "exclude_recent_buyers_days" int not null default 180,
        "exclude_vip" boolean not null default true,
        "exclude_open_deal" boolean not null default true,
        "winback_campaign_id" uuid null,
        "winback_days" int not null default 14,
        "after_winback" text not null default 'suppress',
        "last_preview_count" int not null default 0,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_sunset_policies_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_sunset_policies_scope_uq" on "marketing_sunset_policies" ("tenant_id", "organization_id", coalesce("sales_channel_id", '00000000-0000-0000-0000-000000000000'));`);
        this.addSql(`
      create table if not exists "marketing_sunset_states" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "subject_entity_id" uuid not null,
        "status" text not null default 'watching',
        "winback_started_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_sunset_states_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_sunset_states_subject_uq" on "marketing_sunset_states" ("tenant_id", "organization_id", "subject_entity_id");`);
        this.addSql(`
      create table if not exists "marketing_gdpr_audit_exports" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "scope_kind" text not null,
        "subject_entity_id" uuid null,
        "period_from" timestamptz null,
        "period_to" timestamptz null,
        "format" text not null,
        "file_sha256" text not null,
        "payload" jsonb not null default '{}'::jsonb,
        "generated_by" uuid null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_gdpr_audit_exports_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_gdpr_audit_exports_scope_idx" on "marketing_gdpr_audit_exports" ("tenant_id", "organization_id", "created_at");`);
        this.addSql(`
      create table if not exists "marketing_ad_sync_connections" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "platform" text not null,
        "status" text not null default 'disconnected',
        "account_label" text null,
        "account_external_id" text null,
        "token_expires_at" timestamptz null,
        "last_error" text null,
        "webhook_url" text null,
        "webhook_secret" text null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_ad_sync_connections_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_ad_sync_connections_platform_uq" on "marketing_ad_sync_connections" ("tenant_id", "organization_id", "platform");`);
        this.addSql(`
      create table if not exists "marketing_ad_sync_rules" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "segment_id" uuid null,
        "static_list_id" uuid null,
        "holdout_group_id" uuid null,
        "platform" text not null,
        "mode" text not null,
        "audience_external_id" text null,
        "audience_label" text null,
        "status" text not null default 'draft',
        "exclude_recent_buyers" boolean not null default true,
        "exclude_recent_buyer_days" int not null default 14,
        "exclude_holdout" boolean not null default true,
        "exclude_debtors" boolean not null default false,
        "frequency" text not null default '6h',
        "last_run_at" timestamptz null,
        "last_match_rate" numeric null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_ad_sync_rules_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_ad_sync_rules_scope_idx" on "marketing_ad_sync_rules" ("tenant_id", "organization_id", "status");`);
        this.addSql(`
      create table if not exists "marketing_ad_sync_memberships" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "rule_id" uuid not null,
        "subject_entity_id" uuid null,
        "identifier_hash" text not null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_ad_sync_memberships_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_ad_sync_memberships_hash_uq" on "marketing_ad_sync_memberships" ("rule_id", "identifier_hash");`);
        this.addSql(`create index if not exists "marketing_ad_sync_memberships_subject_idx" on "marketing_ad_sync_memberships" ("tenant_id", "organization_id", "subject_entity_id");`);
        this.addSql(`
      create table if not exists "marketing_ad_sync_runs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "rule_id" uuid not null,
        "status" text not null default 'ok',
        "added_count" int not null default 0,
        "removed_count" int not null default 0,
        "filtered_count" int not null default 0,
        "match_rate" numeric null,
        "error" text null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_ad_sync_runs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_ad_sync_runs_rule_idx" on "marketing_ad_sync_runs" ("tenant_id", "organization_id", "rule_id", "created_at");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_ad_sync_runs";`);
        this.addSql(`drop table if exists "marketing_ad_sync_memberships";`);
        this.addSql(`drop table if exists "marketing_ad_sync_rules";`);
        this.addSql(`drop table if exists "marketing_ad_sync_connections";`);
        this.addSql(`drop table if exists "marketing_gdpr_audit_exports";`);
        this.addSql(`drop table if exists "marketing_sunset_states";`);
        this.addSql(`drop table if exists "marketing_sunset_policies";`);
        this.addSql(`drop table if exists "marketing_domain_warmup_daily_logs";`);
        this.addSql(`drop table if exists "marketing_domain_warmup_plans";`);
        this.addSql(`drop table if exists "marketing_bandit_weight_logs";`);
        this.addSql(`drop table if exists "marketing_bandit_states";`);
        this.addSql(`drop table if exists "marketing_invoice_guard_states";`);
        this.addSql(`drop table if exists "marketing_invoice_guard_policies";`);
    }
}
