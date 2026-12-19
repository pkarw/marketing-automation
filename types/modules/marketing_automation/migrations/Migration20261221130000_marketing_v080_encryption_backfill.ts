import { Migration } from "@mikro-orm/migrations";
import { buildEncryptionMapBackfillSql } from "@open-mercato/shared/lib/encryption/migration-backfill";
import { defaultEncryptionMaps } from "../encryption.js";
/**
 * Forward-only encryption map backfill for v0.8.0 PII columns.
 * Existing tenants never received maps for quiz sessions, loyalty ledger reasons,
 * or growth recommendation evidence.
 */
export class Migration20261221130000_marketing_v080_encryption_backfill extends Migration {
    override async up(): Promise<void> {
        for (const map of defaultEncryptionMaps) {
            this.addSql(buildEncryptionMapBackfillSql(map));
        }
    }
    override async down(): Promise<void> {
        // Forward-only: deleting map rows would silently switch encryption off.
    }
}
