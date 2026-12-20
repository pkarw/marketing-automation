import { Migration } from "@mikro-orm/migrations";
/**
 * v0.12.0 tables: migration studio, immutable journey versions, shadow-run logs,
 * sender pools and bounce-spike circuit-breaker events.
 */
export class Migration20261225120000_marketing_v012 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`alter table "marketing_campaign_runs" add column if not exists "pinned_journey_version_id" uuid null;`);
        this.addSql(`
      create table if not exists "marketing_migration_runs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "provider" text not null,
        "connection_mode" text not null default 'upload',
        "status" text not null default 'draft',
        "source_connection_ref" text null,
        "raw_archive_storage_key" text null,
        "sales_channel_id" uuid null,
        "created_by_user_id" uuid null,
        "include_contacts" boolean not null default true,
        "include_lists" boolean not null default true,
        "include_templates" boolean not null default true,
        "conflict_policy" text not null default 'merge_empty',
        "missing_consent_policy" text not null default 'unrecorded',
        "stop_requested" boolean not null default false,
        "progress_json" jsonb null,
        "summary_json" jsonb null,
        "completed_at" timestamptz null,
        "rolled_back_at" timestamptz null,
        "credentials_erased_at" timestamptz null,
        "archive_deleted_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_migration_runs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_migration_runs_scope_idx" on "marketing_migration_runs" ("tenant_id", "organization_id", "created_at");`);
        this.addSql(`
      create table if not exists "marketing_migration_items" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "migration_run_id" uuid not null,
        "phase" text not null,
        "source_email" text null,
        "source_phone" text null,
        "email_hash" text null,
        "phone_hash" text null,
        "raw_source_payload" jsonb null,
        "person_id" uuid null,
        "created_record_id" uuid null,
        "conflict_kind" text null,
        "decision" text null,
        "status" text not null default 'pending',
        "error_code" text null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_migration_items_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_migration_items_run_idx" on "marketing_migration_items" ("tenant_id", "organization_id", "migration_run_id");`);
        this.addSql(`create index if not exists "marketing_migration_items_email_hash_idx" on "marketing_migration_items" ("tenant_id", "organization_id", "email_hash");`);
        this.addSql(`
      create table if not exists "marketing_journey_versions" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "campaign_id" uuid not null,
        "version_number" integer not null,
        "status" text not null default 'draft',
        "canary_percent" integer not null default 0,
        "shadow_enabled" boolean not null default false,
        "definition_json" jsonb not null,
        "change_summary" text null,
        "created_by" uuid null,
        "published_at" timestamptz null,
        "archived_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_journey_versions_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_journey_versions_number_uq" on "marketing_journey_versions" ("tenant_id", "organization_id", "campaign_id", "version_number");`);
        this.addSql(`create index if not exists "marketing_journey_versions_campaign_idx" on "marketing_journey_versions" ("tenant_id", "organization_id", "campaign_id");`);
        this.addSql(`
      create table if not exists "marketing_shadow_run_entries" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "campaign_id" uuid not null,
        "journey_version_id" uuid null,
        "person_id" uuid null,
        "recipient_email" text null,
        "email_hash" text null,
        "step_id" text null,
        "channel" text null,
        "planned_send_at" timestamptz null,
        "decision" text not null default 'would_send',
        "reason_code" text null,
        "rendered_preview_json" jsonb null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_shadow_run_entries_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_shadow_run_entries_campaign_idx" on "marketing_shadow_run_entries" ("tenant_id", "organization_id", "campaign_id", "created_at");`);
        this.addSql(`create index if not exists "marketing_shadow_run_entries_email_hash_idx" on "marketing_shadow_run_entries" ("tenant_id", "organization_id", "email_hash");`);
        this.addSql(`
      create table if not exists "marketing_sender_pools" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "name" text not null,
        "pool_type" text not null default 'marketing',
        "communication_channel_id" uuid null,
        "fallback_channel_id" uuid null,
        "sales_channel_ids_json" jsonb null,
        "campaign_categories_json" jsonb null,
        "sending_domain" text null,
        "bimi_status" text null,
        "vmc_status" text null,
        "vmc_expires_at" timestamptz null,
        "bimi_logo_svg" text null,
        "postmaster_credential_ref" text null,
        "snds_credential_ref" text null,
        "postmaster_reputation" text null,
        "snds_status" text null,
        "spam_rate_json" jsonb null,
        "reputation_synced_at" timestamptz null,
        "circuit_status" text not null default 'ok',
        "circuit_mode" text not null default 'auto_pause',
        "hard_bounce_threshold" double precision not null default 0.05,
        "complaint_threshold" double precision not null default 0.003,
        "window_minutes" integer not null default 15,
        "min_attempts" integer not null default 100,
        "soft_resume_until" timestamptz null,
        "tripped_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_sender_pools_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_sender_pools_scope_idx" on "marketing_sender_pools" ("tenant_id", "organization_id");`);
        this.addSql(`
      create table if not exists "marketing_circuit_breaker_events" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sender_pool_id" uuid not null,
        "event_kind" text not null default 'tripped',
        "hard_bounce_rate" double precision not null default 0,
        "complaint_rate" double precision not null default 0,
        "attempts" integer not null default 0,
        "sample_error_summary" text null,
        "top_triggers_json" jsonb null,
        "paused_campaign_ids_json" jsonb null,
        "operator_note" text null,
        "created_by" uuid null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_circuit_breaker_events_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_circuit_breaker_events_pool_idx" on "marketing_circuit_breaker_events" ("tenant_id", "organization_id", "sender_pool_id", "created_at");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_circuit_breaker_events";`);
        this.addSql(`drop table if exists "marketing_sender_pools";`);
        this.addSql(`drop table if exists "marketing_shadow_run_entries";`);
        this.addSql(`drop table if exists "marketing_journey_versions";`);
        this.addSql(`drop table if exists "marketing_migration_items";`);
        this.addSql(`drop table if exists "marketing_migration_runs";`);
    }
}
