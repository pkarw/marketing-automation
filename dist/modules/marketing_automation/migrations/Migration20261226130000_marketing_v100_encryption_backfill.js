import { Migration } from "@mikro-orm/migrations";
import { buildEncryptionMapBackfillSql } from "@open-mercato/shared/lib/encryption/migration-backfill";
import { defaultEncryptionMaps } from "../encryption.js";
/**
 * Forward-only encryption map backfill for v1.0.0 customer Web Push subscriptions.
 */
export class Migration20261226130000_marketing_v100_encryption_backfill extends Migration {
    async up() {
        for (const map of defaultEncryptionMaps) {
            this.addSql(buildEncryptionMapBackfillSql(map));
        }
    }
    async down() {
        // Forward-only: deleting map rows would silently switch encryption off.
    }
}
