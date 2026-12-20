import { Migration } from "@mikro-orm/migrations";
import { buildEncryptionMapBackfillSql } from "@open-mercato/shared/lib/encryption/migration-backfill";
import { defaultEncryptionMaps } from "../encryption.js";
/**
 * Forward-only encryption map backfill for v0.12.0 migration items and shadow-run entries.
 */
export class Migration20261225130000_marketing_v012_encryption_backfill extends Migration {
    async up() {
        for (const map of defaultEncryptionMaps) {
            this.addSql(buildEncryptionMapBackfillSql(map));
        }
    }
    async down() {
        // Forward-only: deleting map rows would silently switch encryption off.
    }
}
