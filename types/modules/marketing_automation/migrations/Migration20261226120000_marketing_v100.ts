import { Migration } from "@mikro-orm/migrations";
/**
 * v1.0.0 GA tables: playbook installs, customer Web Push subscriptions,
 * WhatsApp HSM templates, SLA snapshots, plus Rich In-App columns on portal messages.
 */
export class Migration20261226120000_marketing_v100 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "format" text null;`);
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "portal_slot" text null;`);
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "segment_id" uuid null;`);
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "frequency_session" integer null;`);
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "frequency_day" integer null;`);
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "frequency_week" integer null;`);
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "hide_after_cta" boolean null;`);
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "starts_at" timestamptz null;`);
        this.addSql(`alter table "marketing_portal_messages" add column if not exists "style_variant" text null;`);
        this.addSql(`
      create table if not exists "marketing_playbook_installs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "playbook_id" text not null,
        "playbook_version" text not null default '1.0.0',
        "source_kind" text not null default 'catalog',
        "status" text not null default 'installed',
        "sales_channel_id" uuid null,
        "installed_by_user_id" uuid null,
        "artifact_manifest_json" jsonb null,
        "internal_manifest_checksum" text null,
        "uninstalled_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_playbook_installs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_playbook_installs_scope_idx" on "marketing_playbook_installs" ("tenant_id", "organization_id", "created_at");`);
        this.addSql(`
      create table if not exists "marketing_push_subscriptions" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "customer_id" uuid not null,
        "sales_channel_id" uuid null,
        "endpoint" text not null,
        "p256dh" text not null,
        "auth" text not null,
        "subscription_raw_json" jsonb null,
        "contact_email" text null,
        "email_hash" text null,
        "endpoint_hash" text not null,
        "channel_status" text not null default 'active',
        "user_agent_family" text null,
        "browser_family" text null,
        "device_class" text null,
        "opted_in_at" timestamptz null,
        "last_seen_at" timestamptz null,
        "pruned_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_push_subscriptions_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_push_subscriptions_scope_idx" on "marketing_push_subscriptions" ("tenant_id", "organization_id", "customer_id");`);
        this.addSql(`create index if not exists "marketing_push_subscriptions_endpoint_hash_idx" on "marketing_push_subscriptions" ("tenant_id", "organization_id", "endpoint_hash");`);
        this.addSql(`create index if not exists "marketing_push_subscriptions_email_hash_idx" on "marketing_push_subscriptions" ("tenant_id", "organization_id", "email_hash");`);
        this.addSql(`
      create table if not exists "marketing_whatsapp_templates" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "name" text not null,
        "language" text not null default 'en',
        "category" text not null default 'utility',
        "status" text not null default 'pending',
        "rejection_reason" text null,
        "body_preview" text null,
        "parameter_labels_json" jsonb null,
        "meta_waba_internal_ref" text null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_whatsapp_templates_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_whatsapp_templates_scope_idx" on "marketing_whatsapp_templates" ("tenant_id", "organization_id", "name");`);
        this.addSql(`
      create table if not exists "marketing_sla_snapshots" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "channel" text not null default 'all',
        "p50_ms" integer not null default 0,
        "p95_ms" integer not null default 0,
        "p99_ms" integer not null default 0,
        "waiting" integer not null default 0,
        "active" integer not null default 0,
        "delayed" integer not null default 0,
        "headroom_percent" integer not null default 100,
        "aimd_state" text not null default 'nominal',
        "aimd_rate_percent" integer not null default 100,
        "lost_messages" integer not null default 0,
        "queue_mode" text not null default 'local',
        "metrics_json" jsonb null,
        "worker_host_internal" text null,
        "captured_at" timestamptz not null default now(),
        "created_at" timestamptz not null default now(),
        constraint "marketing_sla_snapshots_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_sla_snapshots_scope_idx" on "marketing_sla_snapshots" ("tenant_id", "organization_id", "captured_at");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_sla_snapshots";`);
        this.addSql(`drop table if exists "marketing_whatsapp_templates";`);
        this.addSql(`drop table if exists "marketing_push_subscriptions";`);
        this.addSql(`drop table if exists "marketing_playbook_installs";`);
    }
}
