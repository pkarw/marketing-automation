import { Migration } from "@mikro-orm/migrations";
/**
 * v0.11.0 tables: idempotency keys, ESP webhook diagnostics, immutable template revisions,
 * replayable DLQ envelopes, and pinned template versions on campaign runs.
 */
export class Migration20261224120000_marketing_v011 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`alter table "marketing_campaign_runs" add column if not exists "pinned_template_version_id" uuid null;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "job_type" text null;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "provider" text null;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "attempts" integer not null default 1;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "error_code_normalized" text null;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "encrypted_replay_envelope" text null;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "envelope_expires_at" timestamptz null;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "envelope_erased_reason" text null;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "dismissed_at" timestamptz null;`);
        this.addSql(`alter table "marketing_dispatch_dead_letters" add column if not exists "replayed_at" timestamptz null;`);
        this.addSql(`
      create table if not exists "marketing_idempotency_keys" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "idempotency_key" text not null,
        "kind" text not null,
        "campaign_id" uuid null,
        "run_id" uuid null,
        "step_id" text null,
        "subject_entity_id" uuid null,
        "blocked_count" integer not null default 0,
        "last_blocked_at" timestamptz null,
        "last_block_reason" text null,
        "expires_at" timestamptz not null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_idempotency_keys_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_idempotency_keys_scope_key_uq" on "marketing_idempotency_keys" ("tenant_id", "organization_id", "idempotency_key");`);
        this.addSql(`create index if not exists "marketing_idempotency_keys_expires_idx" on "marketing_idempotency_keys" ("tenant_id", "organization_id", "expires_at");`);
        this.addSql(`
      create table if not exists "marketing_esp_webhook_logs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "provider" text not null,
        "hmac_status" text not null,
        "resolved_brand_id" uuid null,
        "event_type" text null,
        "http_status" integer not null,
        "raw_error_code" text null,
        "redacted_payload" jsonb null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_esp_webhook_logs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_esp_webhook_logs_scope_idx" on "marketing_esp_webhook_logs" ("tenant_id", "organization_id", "created_at");`);
        this.addSql(`
      create table if not exists "marketing_template_revisions" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "template_id" uuid not null,
        "template_kind" text not null,
        "version_number" integer not null,
        "snapshot_json" jsonb not null,
        "change_summary" text null,
        "created_by" uuid null,
        "restored_from_version" integer null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_template_revisions_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_template_revisions_version_uq" on "marketing_template_revisions" ("tenant_id", "organization_id", "template_kind", "template_id", "version_number");`);
        this.addSql(`create index if not exists "marketing_template_revisions_template_idx" on "marketing_template_revisions" ("tenant_id", "organization_id", "template_id");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_template_revisions";`);
        this.addSql(`drop table if exists "marketing_esp_webhook_logs";`);
        this.addSql(`drop table if exists "marketing_idempotency_keys";`);
    }
}
