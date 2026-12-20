import { Migration } from "@mikro-orm/migrations";
import { buildEncryptionMapBackfillSql } from "@open-mercato/shared/lib/encryption/migration-backfill";
import { defaultEncryptionMaps } from "../encryption.js";
/**
 * Forward-only encryption map backfill for v0.11.0 replay envelopes and webhook diagnostics.
 */
export class Migration20261224130000_marketing_v011_encryption_backfill extends Migration {
    async up() {
        for (const map of defaultEncryptionMaps) {
            this.addSql(buildEncryptionMapBackfillSql(map));
        }
    }
    async down() {
        // Forward-only: deleting map rows would silently switch encryption off.
    }
}
