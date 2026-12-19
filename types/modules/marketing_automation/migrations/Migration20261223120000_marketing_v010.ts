import { Migration } from "@mikro-orm/migrations";
/**
 * v0.10.0 tables: 1-click channel providers, ecosystem connectors, analytics/UTM,
 * delivery logs and SDK extension overrides. Every table is tenant + organization scoped.
 */
export class Migration20261223120000_marketing_v010 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
      create table if not exists "marketing_channel_provider_configs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "channel_type" text not null,
        "provider_key" text not null,
        "status" text not null default 'disconnected',
        "is_default" boolean not null default false,
        "sender_config_json" jsonb null,
        "dns_last_checked_at" timestamptz null,
        "dns_status_json" jsonb null,
        "credential_ref_id" text null,
        "api_key" text null,
        "webhook_secret" text null,
        "smtp_password" text null,
        "key_mask" text null,
        "last_error" text null,
        "last_health_at" timestamptz null,
        "adapter_source" text null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_channel_provider_configs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_channel_provider_configs_scope_uq" on "marketing_channel_provider_configs" ("tenant_id", "organization_id", coalesce("sales_channel_id", '00000000-0000-0000-0000-000000000000'), "provider_key");`);
        this.addSql(`
      create table if not exists "marketing_ecosystem_connector_configs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "connector_type" text not null,
        "status" text not null default 'disconnected',
        "paused" boolean not null default false,
        "credential_ref_id" text null,
        "channel_meta_json" jsonb null,
        "inbound_token_hash" text null,
        "webhook_url" text null,
        "bot_token" text null,
        "hmac_secret" text null,
        "inbound_token" text null,
        "secret_mask" text null,
        "last_error" text null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_ecosystem_connector_configs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_ecosystem_connector_configs_scope_idx" on "marketing_ecosystem_connector_configs" ("tenant_id", "organization_id", "connector_type");`);
        this.addSql(`create index if not exists "marketing_ecosystem_connector_configs_token_idx" on "marketing_ecosystem_connector_configs" ("inbound_token_hash");`);
        this.addSql(`
      create table if not exists "marketing_analytics_utm_configs" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "sales_channel_id" uuid null,
        "utm_enabled" boolean not null default false,
        "utm_channels_json" jsonb null,
        "utm_template_json" jsonb null,
        "preserve_manual_utm" boolean not null default true,
        "ga4_enabled" boolean not null default false,
        "posthog_enabled" boolean not null default false,
        "events_json" jsonb null,
        "credential_ref_ids_json" jsonb null,
        "ga4_measurement_id" text null,
        "ga4_api_secret" text null,
        "posthog_api_key" text null,
        "posthog_region" text not null default 'eu',
        "posthog_host" text null,
        "ga4_secret_mask" text null,
        "posthog_key_mask" text null,
        "ga4_sent_24h" int not null default 0,
        "posthog_sent_24h" int not null default 0,
        "ga4_errors_24h" int not null default 0,
        "posthog_errors_24h" int not null default 0,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_analytics_utm_configs_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_analytics_utm_configs_scope_uq" on "marketing_analytics_utm_configs" ("tenant_id", "organization_id", coalesce("sales_channel_id", '00000000-0000-0000-0000-000000000000'));`);
        this.addSql(`
      create table if not exists "marketing_ecosystem_deliveries" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "connector_id" uuid not null,
        "event_key" text not null,
        "event_label" text null,
        "target_host" text null,
        "http_status" int null,
        "duration_ms" int null,
        "attempts" int not null default 1,
        "signature_preview" text null,
        "response_body" text null,
        "error" text null,
        "created_at" timestamptz not null default now(),
        constraint "marketing_ecosystem_deliveries_pkey" primary key ("id")
      );
    `);
        this.addSql(`create index if not exists "marketing_ecosystem_deliveries_scope_idx" on "marketing_ecosystem_deliveries" ("tenant_id", "organization_id", "created_at");`);
        this.addSql(`
      create table if not exists "marketing_sdk_extension_overrides" (
        "id" uuid not null default gen_random_uuid(),
        "tenant_id" uuid not null,
        "organization_id" uuid not null,
        "extension_id" text not null,
        "enabled" boolean not null default true,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz not null default now(),
        constraint "marketing_sdk_extension_overrides_pkey" primary key ("id")
      );
    `);
        this.addSql(`create unique index if not exists "marketing_sdk_extension_overrides_key_uq" on "marketing_sdk_extension_overrides" ("tenant_id", "organization_id", "extension_id");`);
    }
    override async down(): Promise<void> {
        this.addSql('drop table if exists "marketing_sdk_extension_overrides";');
        this.addSql('drop table if exists "marketing_ecosystem_deliveries";');
        this.addSql('drop table if exists "marketing_analytics_utm_configs";');
        this.addSql('drop table if exists "marketing_ecosystem_connector_configs";');
        this.addSql('drop table if exists "marketing_channel_provider_configs";');
    }
}
