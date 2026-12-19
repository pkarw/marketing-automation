import { Migration } from "@mikro-orm/migrations";
/**
 * v0.8.0 tables: zero-party quizzes, loyalty ledger, growth recommendations, fatigue policies.
 * Every table is tenant + organization scoped. Indexes cover the send-path and CRM lookups.
 */
export class Migration20261221120000_marketing_v080 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
      create table if not exists "marketing_quiz_configs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "form_id" uuid null,
        "slug" text not null,
        "title" text not null,
        "template_key" text not null default 'blank',
        "presentation" text not null default 'inline',
        "status" text not null default 'draft',
        "capture_mode" text not null default 'required',
        "crm_entity" text not null default 'customers:person',
        "overwrite_policy" text not null default 'fill_empty',
        "field_mappings" jsonb not null default '[]'::jsonb,
        "recommendation_rules" jsonb not null default '[]'::jsonb,
        "display_config" jsonb not null default '{}'::jsonb,
        "coupon_config" jsonb not null default '{}'::jsonb,
        "journey_id" uuid null,
        "origin" text null,
        "reviewed_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_quiz_configs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_quiz_configs_slug_uq" on "marketing_quiz_configs" ("tenant_id", "organization_id", "slug");`);
        this.addSql(`create index if not exists "marketing_quiz_configs_scope_idx" on "marketing_quiz_configs" ("tenant_id", "organization_id", "status");`);
        this.addSql(`
      create table if not exists "marketing_quiz_sessions" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "quiz_id" uuid not null,
        "subject_entity_id" uuid null,
        "email" text null,
        "normalized_email_hash" text null,
        "answers" jsonb not null default '{}'::jsonb,
        "result" jsonb not null default '{}'::jsonb,
        "anonymous" boolean not null default true,
        "consent_recorded" boolean not null default false,
        "completed_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_quiz_sessions_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_quiz_sessions_quiz_idx" on "marketing_quiz_sessions" ("tenant_id", "organization_id", "quiz_id", "created_at");`);
        this.addSql(`create index if not exists "marketing_quiz_sessions_subject_idx" on "marketing_quiz_sessions" ("tenant_id", "organization_id", "subject_entity_id");`);
        this.addSql(`create index if not exists "marketing_quiz_sessions_email_hash_idx" on "marketing_quiz_sessions" ("tenant_id", "organization_id", "normalized_email_hash");`);
        this.addSql(`
      create table if not exists "marketing_loyalty_configs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "status" text not null default 'draft',
        "currency_names" jsonb not null default '{}'::jsonb,
        "earn_rules" jsonb not null default '[]'::jsonb,
        "expiry_months" int null,
        "remind_days_before_expiry" int null,
        "grace_period_days" int not null default 30,
        "protect_manual_tiers" boolean not null default true,
        "qualification" text not null default 'spend',
        "qualification_window_months" int not null default 12,
        "referral_config" jsonb not null default '{}'::jsonb,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_loyalty_configs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_loyalty_configs_scope_uq" on "marketing_loyalty_configs" ("tenant_id", "organization_id", coalesce("sales_channel_id", '00000000-0000-0000-0000-000000000000'));`);
        this.addSql(`
      create table if not exists "marketing_loyalty_tiers" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "config_id" uuid not null,
        "key" text not null,
        "name" text not null,
        "threshold" numeric not null default 0,
        "points_multiplier" numeric not null default 1,
        "customer_group_id" uuid null,
        "sort_order" int not null default 0,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_loyalty_tiers_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_loyalty_tiers_key_uq" on "marketing_loyalty_tiers" ("tenant_id", "organization_id", "config_id", "key");`);
        this.addSql(`
      create table if not exists "marketing_loyalty_rewards" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "config_id" uuid not null,
        "name" text not null,
        "points_cost" int not null,
        "promotion_id" uuid null,
        "validity_days" int not null default 30,
        "status" text not null default 'active',
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_loyalty_rewards_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_loyalty_rewards_config_idx" on "marketing_loyalty_rewards" ("tenant_id", "organization_id", "config_id", "status");`);
        this.addSql(`
      create table if not exists "marketing_loyalty_accounts" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "subject_entity_id" uuid not null,
        "available_points" int not null default 0,
        "pending_points" int not null default 0,
        "lifetime_points" int not null default 0,
        "tier_key" text not null default 'bronze',
        "tier_locked_manual" boolean not null default false,
        "tier_at_risk_until" timestamptz null,
        "qualifying_spend" numeric not null default 0,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_loyalty_accounts_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_loyalty_accounts_subject_uq" on "marketing_loyalty_accounts" ("tenant_id", "organization_id", "subject_entity_id");`);
        this.addSql(`
      create table if not exists "marketing_loyalty_ledger" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "account_id" uuid not null,
        "subject_entity_id" uuid not null,
        "delta" int not null,
        "balance_after" int not null,
        "kind" text not null,
        "status" text not null default 'available',
        "reason" text null,
        "order_id" uuid null,
        "actor_user_id" uuid null,
        "available_at" timestamptz null,
        "expires_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_loyalty_ledger_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_loyalty_ledger_account_idx" on "marketing_loyalty_ledger" ("tenant_id", "organization_id", "account_id", "created_at");`);
        this.addSql(`create index if not exists "marketing_loyalty_ledger_order_idx" on "marketing_loyalty_ledger" ("tenant_id", "organization_id", "order_id");`);
        this.addSql(`create unique index if not exists "marketing_loyalty_ledger_order_kind_uq" on "marketing_loyalty_ledger" ("tenant_id", "organization_id", "order_id", "kind") where "order_id" is not null;`);
        this.addSql(`
      create table if not exists "marketing_loyalty_redemptions" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "account_id" uuid not null,
        "subject_entity_id" uuid not null,
        "reward_id" uuid not null,
        "points_spent" int not null,
        "coupon_code" text null,
        "status" text not null default 'issued',
        "expires_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_loyalty_redemptions_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_loyalty_redemptions_subject_idx" on "marketing_loyalty_redemptions" ("tenant_id", "organization_id", "subject_entity_id", "created_at");`);
        this.addSql(`
      create table if not exists "marketing_growth_recommendations" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "kind" text not null,
        "priority" text not null default 'high',
        "title" text not null,
        "evidence" jsonb not null default '{}'::jsonb,
        "estimated_impact" numeric null,
        "status" text not null default 'open',
        "snoozed_until" timestamptz null,
        "plan" jsonb not null default '{}'::jsonb,
        "draft_ids" jsonb not null default '[]'::jsonb,
        "detected_at" timestamptz not null default now(),
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_growth_recommendations_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_growth_recommendations_inbox_idx" on "marketing_growth_recommendations" ("tenant_id", "organization_id", "status", "detected_at");`);
        this.addSql(`
      create table if not exists "marketing_fatigue_policies" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "enabled" boolean not null default false,
        "scope" text not null default 'tenant',
        "max_24h" int not null default 2,
        "max_7d" int not null default 5,
        "max_30d" int null,
        "channel_caps" jsonb not null default '{}'::jsonb,
        "allow_high_priority_overflow" boolean not null default false,
        "on_limit" text not null default 'defer_until_slot',
        "max_defer_hours" int not null default 48,
        "respect_quiet_hours" boolean not null default true,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_fatigue_policies_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_fatigue_policies_scope_uq" on "marketing_fatigue_policies" ("tenant_id", "organization_id", coalesce("sales_channel_id", '00000000-0000-0000-0000-000000000000'));`);
        this.addSql(`
      create table if not exists "marketing_fatigue_decisions" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "subject_entity_id" uuid not null,
        "campaign_id" uuid null,
        "run_id" uuid null,
        "channel" text not null,
        "priority" text not null,
        "action" text not null,
        "reason" text not null,
        "deferred_until" timestamptz null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_fatigue_decisions_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_fatigue_decisions_subject_idx" on "marketing_fatigue_decisions" ("tenant_id", "organization_id", "subject_entity_id", "created_at");`);
        this.addSql(`create index if not exists "marketing_fatigue_decisions_report_idx" on "marketing_fatigue_decisions" ("tenant_id", "organization_id", "action", "created_at");`);
        this.addSql(`create index if not exists "mkt_sends_subject_channel_window_idx" on "marketing_message_sends" ("tenant_id", "subject_entity_id", "sent_at", "channel");`);
        this.addSql(`alter table "marketing_referral_redemptions" add column if not exists "reward_status" text null;`);
        this.addSql(`alter table "marketing_referral_redemptions" add column if not exists "referred_coupon_code" text null;`);
        this.addSql(`alter table "marketing_referral_redemptions" add column if not exists "referrer_coupon_code" text null;`);
        this.addSql(`alter table "marketing_referral_redemptions" add column if not exists "fraud_reason" text null;`);
        this.addSql(`alter table "marketing_referral_redemptions" add column if not exists "hold_until" timestamptz null;`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_fatigue_decisions";`);
        this.addSql(`drop table if exists "marketing_fatigue_policies";`);
        this.addSql(`drop table if exists "marketing_growth_recommendations";`);
        this.addSql(`drop table if exists "marketing_loyalty_redemptions";`);
        this.addSql(`drop table if exists "marketing_loyalty_ledger";`);
        this.addSql(`drop table if exists "marketing_loyalty_accounts";`);
        this.addSql(`drop table if exists "marketing_loyalty_rewards";`);
        this.addSql(`drop table if exists "marketing_loyalty_tiers";`);
        this.addSql(`drop table if exists "marketing_loyalty_configs";`);
        this.addSql(`drop table if exists "marketing_quiz_sessions";`);
        this.addSql(`drop table if exists "marketing_quiz_configs";`);
    }
}
