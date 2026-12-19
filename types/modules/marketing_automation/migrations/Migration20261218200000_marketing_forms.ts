import { Migration } from "@mikro-orm/migrations";
export class Migration20261218200000_marketing_forms extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
      create table "marketing_forms" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "slug" text not null,
        "title" text not null,
        "description" text null,
        "fields" jsonb not null,
        "consent_text" text null,
        "double_opt_in_enabled" boolean not null default true,
        "confirmation_email_subject" text null,
        "confirmation_email_document" jsonb null,
        "thank_you_message" text null,
        "redirect_url" text null,
        "static_list_id" uuid null,
        "trigger_journey_id" uuid null,
        "status" text not null default 'draft',
        "origin" text null,
        "reviewed_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_forms_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index "marketing_forms_slug_uq" on "marketing_forms" ("tenant_id", "organization_id", "slug");`);
        this.addSql(`create index "marketing_forms_scope_idx" on "marketing_forms" ("tenant_id", "organization_id", "status");`);
        this.addSql(`
      create table "marketing_form_submissions" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "form_id" uuid not null,
        "email" text not null,
        "normalized_email_hash" text not null,
        "payload" jsonb not null,
        "status" text not null default 'pending_doi',
        "contact_id" uuid null,
        "ip_hash" text null,
        "user_agent" text null,
        "submitted_at" timestamptz not null default now(),
        "confirmed_at" timestamptz null,
        constraint "marketing_form_submissions_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index "marketing_form_submissions_form_idx" on "marketing_form_submissions" ("tenant_id", "organization_id", "form_id");`);
        this.addSql(`
      create table "marketing_doi_tokens" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "submission_id" uuid not null,
        "token_hash" text not null,
        "email" text not null,
        "expires_at" timestamptz not null,
        "consumed_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_doi_tokens_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index "marketing_doi_tokens_hash_idx" on "marketing_doi_tokens" ("token_hash");`);
    }
    override async down(): Promise<void> {
        this.addSql(`drop table if exists "marketing_doi_tokens";`);
        this.addSql(`drop table if exists "marketing_form_submissions";`);
        this.addSql(`drop table if exists "marketing_forms";`);
    }
}
