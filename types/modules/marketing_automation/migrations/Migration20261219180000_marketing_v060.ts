import { Migration } from "@mikro-orm/migrations";
export class Migration20261219180000_marketing_v060 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
      create table if not exists "marketing_issued_coupons" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "campaign_id" uuid not null,
        "run_id" uuid null,
        "contact_id" uuid not null,
        "promotion_id" uuid null,
        "code" text not null,
        "expires_at" timestamptz null,
        "redeemed_at" timestamptz null,
        "order_id" uuid null,
        "discount_amount" numeric null,
        "currency_code" text null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_issued_coupons_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_issued_coupons_code_uq" on "marketing_issued_coupons" ("tenant_id", "organization_id", "code");`);
        this.addSql(`create index if not exists "marketing_issued_coupons_contact_idx" on "marketing_issued_coupons" ("tenant_id", "organization_id", "contact_id", "campaign_id");`);
        this.addSql(`
      create table if not exists "marketing_portal_messages" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "customer_id" uuid not null,
        "campaign_id" uuid null,
        "run_id" uuid null,
        "placement" text not null,
        "variant" text not null,
        "title" text not null,
        "body" text not null,
        "cta_label" text null,
        "cta_url" text null,
        "coupon_code" text null,
        "priority" int not null default 2,
        "is_service_notice" boolean not null default false,
        "expires_at" timestamptz null,
        "impressions" int not null default 0,
        "clicked_at" timestamptz null,
        "dismissed_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_portal_messages_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_portal_messages_customer_idx" on "marketing_portal_messages" ("tenant_id", "organization_id", "customer_id", "placement");`);
        this.addSql(`
      create table if not exists "marketing_staff_push_throttles" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "user_id" uuid not null,
        "contact_id" uuid not null,
        "count" int not null default 1,
        "sent_at" timestamptz not null default now(),
        constraint "marketing_staff_push_throttles_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_staff_push_throttle_uq" on "marketing_staff_push_throttles" ("tenant_id", "organization_id", "user_id", "contact_id");`);
        this.addSql(`alter table "marketing_contact_preferences" add column if not exists "consent_portal" text null;`);
        this.addSql(`alter table "marketing_contact_preferences" add column if not exists "snoozed_until" timestamptz null;`);
        this.addSql(`alter table "marketing_contact_preferences" add column if not exists "preferred_locale" text null;`);
        this.addSql(`alter table "marketing_contact_preferences" add column if not exists "subscribed_topic_list_ids" jsonb null;`);
    }
    override async down(): Promise<void> {
        this.addSql(`alter table "marketing_contact_preferences" drop column if exists "subscribed_topic_list_ids";`);
        this.addSql(`alter table "marketing_contact_preferences" drop column if exists "preferred_locale";`);
        this.addSql(`alter table "marketing_contact_preferences" drop column if exists "snoozed_until";`);
        this.addSql(`alter table "marketing_contact_preferences" drop column if exists "consent_portal";`);
        this.addSql(`drop table if exists "marketing_staff_push_throttles";`);
        this.addSql(`drop table if exists "marketing_portal_messages";`);
        this.addSql(`drop table if exists "marketing_issued_coupons";`);
    }
}
