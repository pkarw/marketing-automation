import { Migration } from "@mikro-orm/migrations";
/** So a segment an agent wrote can show the same unreviewed badge as a campaign. */
export class Migration20261218153000_marketing_segment_origin extends Migration {
    async up() {
        this.addSql('alter table "marketing_segments" add column "origin" text null;');
        this.addSql('alter table "marketing_segments" add column "reviewed_at" timestamptz null;');
    }
    async down() {
        this.addSql('alter table "marketing_segments" drop column if exists "reviewed_at";');
        this.addSql('alter table "marketing_segments" drop column if exists "origin";');
    }
}
