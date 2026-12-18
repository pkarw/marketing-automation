import { Migration } from "@mikro-orm/migrations";
/**
 * Stage 1 of the marketer studio: the blind email index, brand kit, run waits, email templates,
 * and the broadcast columns on a campaign.
 *
 * Every column is nullable or defaulted, so a campaign stored before this migration keeps meaning
 * what it meant: `mode` defaults to `journey` and the new jsonb is null.
 */
export class Migration20261218140000_marketing_studio_stage1 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`alter table "marketing_campaigns" add column "mode" text not null default 'journey';`);
        this.addSql(`alter table "marketing_campaigns" add column "broadcast_config" jsonb null;`);
        this.addSql(`alter table "marketing_campaigns" add column "origin" text null;`);
        this.addSql(`alter table "marketing_campaigns" add column "reviewed_at" timestamptz null;`);
        this.addSql(`alter table "marketing_campaign_revisions" add column "origin" text null;`);
        this.addSql(`alter table "marketing_campaign_revisions" add column "reviewed_at" timestamptz null;`);
        this.addSql(`
      create table "marketing_email_index" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "email_hmac" text not null,
        "subject_entity_id" uuid null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_email_index_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index "marketing_email_index_subject_uq" on "marketing_email_index" ("tenant_id", "organization_id", "email_hmac", "subject_entity_id");`);
        this.addSql(`create index "marketing_email_index_hmac_idx" on "marketing_email_index" ("tenant_id", "organization_id", "email_hmac");`);
        this.addSql(`
      create table "marketing_brand_kits" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "kit" jsonb not null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_brand_kits_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index "marketing_brand_kits_scope_uq" on "marketing_brand_kits" ("tenant_id", "organization_id");`);
        this.addSql(`
      create table "marketing_run_waits" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "run_id" uuid not null,
        "campaign_id" uuid not null,
        "subject_entity_id" uuid null,
        "event_id" text not null,
        "step_id" text not null,
        "timeout_at" timestamptz not null,
        "status" text not null default 'waiting',
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_run_waits_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index "marketing_run_waits_step_uq" on "marketing_run_waits" ("tenant_id", "organization_id", "run_id", "step_id");`);
        this.addSql(`create index "marketing_run_waits_event_idx" on "marketing_run_waits" ("tenant_id", "organization_id", "event_id", "subject_entity_id", "status");`);
        this.addSql(`create index "marketing_run_waits_run_idx" on "marketing_run_waits" ("tenant_id", "organization_id", "run_id", "status");`);
        this.addSql(`create index "marketing_run_waits_timeout_idx" on "marketing_run_waits" ("status", "timeout_at");`);
        this.addSql(`
      create table "marketing_email_templates" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "name" text not null,
        "key" text null,
        "document" jsonb not null,
        "origin" text null,
        "reviewed_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        "deleted_at" timestamptz null,
        constraint "marketing_email_templates_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index "marketing_email_templates_scope_idx" on "marketing_email_templates" ("tenant_id", "organization_id", "deleted_at");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_email_templates";`);
        this.addSql(`drop table if exists "marketing_run_waits";`);
        this.addSql(`drop table if exists "marketing_brand_kits";`);
        this.addSql(`drop table if exists "marketing_email_index";`);
        this.addSql(`alter table "marketing_campaign_revisions" drop column if exists "reviewed_at";`);
        this.addSql(`alter table "marketing_campaign_revisions" drop column if exists "origin";`);
        this.addSql(`alter table "marketing_campaigns" drop column if exists "reviewed_at";`);
        this.addSql(`alter table "marketing_campaigns" drop column if exists "origin";`);
        this.addSql(`alter table "marketing_campaigns" drop column if exists "broadcast_config";`);
        this.addSql(`alter table "marketing_campaigns" drop column if exists "mode";`);
    }
}
