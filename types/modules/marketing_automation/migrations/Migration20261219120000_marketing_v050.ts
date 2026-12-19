import { Migration } from "@mikro-orm/migrations";
export class Migration20261219120000_marketing_v050 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`alter table "marketing_product_watches" add column if not exists "watch_kind" text not null default 'price_drop';`);
        this.addSql(`alter table "marketing_product_watches" add column if not exists "warehouse_id" uuid null;`);
        this.addSql(`alter table "marketing_product_watches" add column if not exists "batch_status" text not null default 'pending';`);
        this.addSql(`alter table "marketing_product_watches" add column if not exists "catalog_product_id" uuid null;`);
        this.addSql(`alter table "marketing_product_watches" add column if not exists "catalog_variant_id" uuid null;`);
        this.addSql(`drop index if exists "marketing_product_watch_uniq";`);
        this.addSql(`create unique index "marketing_product_watch_uniq" on "marketing_product_watches" ("tenant_id", "organization_id", "subject_entity_id", "sku", "watch_kind") where deleted_at is null;`);
        this.addSql(`create index if not exists "mkt_product_watches_kind_idx" on "marketing_product_watches" ("tenant_id", "organization_id", "watch_kind", "batch_status");`);
        this.addSql(`
      create table if not exists "marketing_rfm_snapshots" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "subject_entity_id" uuid not null,
        "previous_group" text null,
        "current_group" text not null,
        "changed_at" timestamptz not null default now(),
        constraint "marketing_rfm_snapshots_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_rfm_snapshots_subject_uq" on "marketing_rfm_snapshots" ("tenant_id", "organization_id", "subject_entity_id");`);
        this.addSql(`create index if not exists "marketing_rfm_snapshots_changed_idx" on "marketing_rfm_snapshots" ("tenant_id", "organization_id", "changed_at");`);
        this.addSql(`
      create table if not exists "marketing_sales_reply_pauses" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "run_id" uuid not null,
        "campaign_id" uuid not null,
        "subject_entity_id" uuid not null,
        "conversation_id" uuid null,
        "message_id" uuid null,
        "channel_id" uuid null,
        "channel_type" text null,
        "message_url" text null,
        "paused_at" timestamptz not null default now(),
        "resume_at" timestamptz null,
        "reaction" text not null default 'pause',
        "explain" text null,
        "resumed_at" timestamptz null,
        constraint "marketing_sales_reply_pauses_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_sales_reply_pauses_run_idx" on "marketing_sales_reply_pauses" ("tenant_id", "organization_id", "run_id");`);
        this.addSql(`create index if not exists "marketing_sales_reply_pauses_subject_idx" on "marketing_sales_reply_pauses" ("tenant_id", "organization_id", "subject_entity_id", "paused_at");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_sales_reply_pauses";`);
        this.addSql(`drop table if exists "marketing_rfm_snapshots";`);
        this.addSql(`drop index if exists "mkt_product_watches_kind_idx";`);
        this.addSql(`drop index if exists "marketing_product_watch_uniq";`);
        this.addSql(`create unique index "marketing_product_watch_uniq" on "marketing_product_watches" ("tenant_id", "organization_id", "subject_entity_id", "sku") where deleted_at is null;`);
        this.addSql(`alter table "marketing_product_watches" drop column if exists "catalog_variant_id";`);
        this.addSql(`alter table "marketing_product_watches" drop column if exists "catalog_product_id";`);
        this.addSql(`alter table "marketing_product_watches" drop column if exists "batch_status";`);
        this.addSql(`alter table "marketing_product_watches" drop column if exists "warehouse_id";`);
        this.addSql(`alter table "marketing_product_watches" drop column if exists "watch_kind";`);
    }
}
