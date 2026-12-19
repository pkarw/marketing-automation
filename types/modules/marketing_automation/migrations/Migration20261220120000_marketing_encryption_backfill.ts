import { Migration } from "@mikro-orm/migrations";
import { buildEncryptionMapBackfillSql } from "@open-mercato/shared/lib/encryption/migration-backfill";
import { defaultEncryptionMaps } from "../encryption.js";
/**
 * Tenant encryption maps are seeded only when a tenant is created. Existing tenants
 * upgraded from v0.2–v0.7 never received maps for the original three entities or the
 * seven tables added in v0.7.1. Forward-only: deleting map rows on down() would
 * silently switch encryption off.
 */
export class Migration20261220120000_marketing_encryption_backfill extends Migration {
    override async up(): Promise<void> {
        for (const map of defaultEncryptionMaps) {
            this.addSql(buildEncryptionMapBackfillSql(map));
        }
    }
    override async down(): Promise<void> {
        // Forward-only: see class doc.
    }
}
