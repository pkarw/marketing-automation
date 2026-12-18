import { Migration } from "@mikro-orm/migrations";
/** Static lists and their members. Consent is stored per member and is never implied. */
export class Migration20261218193000_marketing_static_lists extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
      create table "marketing_static_lists" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "name" text not null,
        "description" text null,
        "source" text not null default 'manual',
        "member_count" int not null default 0,
        "origin" text null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        "deleted_at" timestamptz null,
        constraint "marketing_static_lists_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index "marketing_static_lists_scope_idx" on "marketing_static_lists" ("tenant_id", "organization_id", "deleted_at");`);
        this.addSql(`
      create table "marketing_static_list_members" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "list_id" uuid not null,
        "contact_id" uuid null,
        "email" text not null,
        "normalized_email_hash" text not null,
        "consent_status" text not null,
        "consent_source" text null,
        "added_at" timestamptz not null default now(),
        constraint "marketing_static_list_members_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index "marketing_static_list_members_email_uq" on "marketing_static_list_members" ("tenant_id", "organization_id", "list_id", "normalized_email_hash");`);
        this.addSql(`create index "marketing_static_list_members_list_idx" on "marketing_static_list_members" ("tenant_id", "organization_id", "list_id");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_static_list_members";`);
        this.addSql(`drop table if exists "marketing_static_lists";`);
    }
}
