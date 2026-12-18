import { Migration } from "@mikro-orm/migrations";
export class Migration20261218210000_marketing_deliverability extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
      create table "marketing_email_suppressions" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "email_hash" text not null,
        "reason" text not null,
        "source" text not null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_email_suppressions_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index "marketing_email_suppressions_hash_uq" on "marketing_email_suppressions" ("tenant_id", "organization_id", "email_hash");`);
        this.addSql(`
      create table "marketing_esp_events" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "provider" text not null,
        "event_key" text not null,
        "kind" text not null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_esp_events_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index "marketing_esp_events_key_uq" on "marketing_esp_events" ("tenant_id", "organization_id", "provider", "event_key");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_esp_events";`);
        this.addSql(`drop table if exists "marketing_email_suppressions";`);
    }
}
