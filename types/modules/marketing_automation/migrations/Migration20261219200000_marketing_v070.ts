import { Migration } from "@mikro-orm/migrations";
export class Migration20261219200000_marketing_v070 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
      create table if not exists "marketing_holdout_groups" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "scope" text not null,
        "campaign_id" uuid null,
        "name" text not null,
        "holdout_percent" int not null,
        "status" text not null default 'draft',
        "starts_at" timestamptz null,
        "ends_at" timestamptz null,
        "auto_end" boolean not null default true,
        "created_by" uuid null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_holdout_groups_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_holdout_groups_scope_idx" on "marketing_holdout_groups" ("tenant_id", "organization_id", "status");`);
        this.addSql(`
      create table if not exists "marketing_holdout_assignments" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "holdout_group_id" uuid not null,
        "subject_id" uuid not null,
        "bucket" text not null,
        "assigned_at" timestamptz not null default now(),
        constraint "marketing_holdout_assignments_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_holdout_assignments_uq" on "marketing_holdout_assignments" ("tenant_id", "organization_id", "holdout_group_id", "subject_id");`);
        this.addSql(`create index if not exists "marketing_holdout_assignments_subject_idx" on "marketing_holdout_assignments" ("tenant_id", "organization_id", "subject_id");`);
        this.addSql(`
      create table if not exists "marketing_campaign_approvals" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "resource_type" text not null,
        "resource_id" uuid not null,
        "revision_id" text not null,
        "status" text not null default 'draft',
        "submitted_by" uuid null,
        "submitted_at" timestamptz not null default now(),
        "reviewed_by" uuid null,
        "reviewed_at" timestamptz null,
        "guardrails_snapshot_json" jsonb not null default '{}'::jsonb,
        "workflow_task_id" uuid null,
        constraint "marketing_campaign_approvals_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_campaign_approvals_queue_idx" on "marketing_campaign_approvals" ("tenant_id", "organization_id", "status");`);
        this.addSql(`create index if not exists "marketing_campaign_approvals_resource_idx" on "marketing_campaign_approvals" ("tenant_id", "organization_id", "resource_type", "resource_id");`);
        this.addSql(`
      create table if not exists "marketing_approval_comments" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "approval_id" uuid not null,
        "author_id" uuid not null,
        "target_step_id" text null,
        "body" text not null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_approval_comments_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_approval_comments_approval_idx" on "marketing_approval_comments" ("approval_id", "created_at");`);
        this.addSql(`
      create table if not exists "marketing_predictive_daily_snapshots" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "day" text not null,
        "payload" jsonb not null,
        "computed_at" timestamptz not null default now(),
        constraint "marketing_predictive_daily_snapshots_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_predictive_daily_snapshots_uq" on "marketing_predictive_daily_snapshots" ("tenant_id", "organization_id", "day");`);
        this.addSql(`alter table "marketing_campaigns" add column if not exists "sales_channel_id" uuid null;`);
        this.addSql(`alter table "marketing_forms" add column if not exists "sales_channel_id" uuid null;`);
        this.addSql(`alter table "marketing_brand_kits" add column if not exists "sales_channel_id" uuid null;`);
        this.addSql(`alter table "marketing_consents" add column if not exists "sales_channel_id" uuid null;`);
        this.addSql(`alter table "marketing_contact_preferences" add column if not exists "sales_channel_id" uuid null;`);
        this.addSql(`alter table "marketing_brand_kits" drop constraint if exists "marketing_brand_kits_scope_uq";`);
        this.addSql(`drop index if exists "marketing_brand_kits_scope_uq";`);
        this.addSql(`create unique index if not exists "marketing_brand_kits_scope_null_uq" on "marketing_brand_kits" ("tenant_id", "organization_id") where sales_channel_id is null;`);
        this.addSql(`create unique index if not exists "marketing_brand_kits_scope_channel_uq" on "marketing_brand_kits" ("tenant_id", "organization_id", "sales_channel_id") where sales_channel_id is not null;`);
        this.addSql(`alter table "marketing_consents" drop constraint if exists "marketing_consents_subject_channel_uniq";`);
        this.addSql(`drop index if exists "marketing_consents_subject_channel_uniq";`);
        this.addSql(`create unique index if not exists "marketing_consents_subject_channel_null_uq" on "marketing_consents" ("tenant_id", "organization_id", "subject_entity_id", "channel") where sales_channel_id is null;`);
        this.addSql(`create unique index if not exists "marketing_consents_subject_channel_brand_uq" on "marketing_consents" ("tenant_id", "organization_id", "subject_entity_id", "channel", "sales_channel_id") where sales_channel_id is not null;`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop index if exists "marketing_consents_subject_channel_brand_uq";`);
        this.addSql(`drop index if exists "marketing_consents_subject_channel_null_uq";`);
        this.addSql(`alter table "marketing_consents" drop column if exists "sales_channel_id";`);
        this.addSql(`alter table "marketing_contact_preferences" drop column if exists "sales_channel_id";`);
        this.addSql(`drop index if exists "marketing_brand_kits_scope_channel_uq";`);
        this.addSql(`drop index if exists "marketing_brand_kits_scope_null_uq";`);
        this.addSql(`alter table "marketing_brand_kits" drop column if exists "sales_channel_id";`);
        this.addSql(`alter table "marketing_forms" drop column if exists "sales_channel_id";`);
        this.addSql(`alter table "marketing_campaigns" drop column if exists "sales_channel_id";`);
        this.addSql(`drop table if exists "marketing_predictive_daily_snapshots";`);
        this.addSql(`drop table if exists "marketing_approval_comments";`);
        this.addSql(`drop table if exists "marketing_campaign_approvals";`);
        this.addSql(`drop table if exists "marketing_holdout_assignments";`);
        this.addSql(`drop table if exists "marketing_holdout_groups";`);
    }
}
