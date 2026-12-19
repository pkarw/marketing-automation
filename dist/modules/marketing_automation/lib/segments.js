import { MarketingSegment } from "../data/entities.js";
import { matchesAudience } from "./engine/audience.js";
import { SEGMENTS_FIELD } from "./engine/segment-expression.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * How many segments are evaluated per subject.
 *
 * Membership costs no queries — the subject document is already in memory — but it is not free, and it runs
 * per customer on every dispatch and every sweep candidate. A tenant with two hundred segments has a
 * different problem from the one this cap creates.
 */
export const MAX_EVALUATED_SEGMENTS = 200;
export async function loadSegmentDefinitions(em, scope) {
    const rows = await findWithDecryption(em, MarketingSegment, { ...scope, deletedAt: null }, { orderBy: { slug: 'ASC' }, limit: MAX_EVALUATED_SEGMENTS }, scope);
    return rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        expression: (row.expression ?? null),
    }));
}
/** A logger that discards, for membership evaluation where a bad expression is reported by the caller. */
const QUIET_LOGGER = {
    info() { },
    warn() { },
    error() { },
};
/**
 * The slugs of every segment this subject belongs to.
 *
 * Evaluated against the document with the segments key EMPTIED, which is what stops a segment being defined
 * in terms of other segments at evaluation time — the writer refuses such a definition, and this makes the
 * refusal unnecessary to trust.
 *
 * A segment whose expression is null matches everybody, deliberately: "all customers" is a legitimate thing
 * to name and reuse.
 */
export function computeSegmentSlugs(subject, definitions, now) {
    if (definitions.length === 0)
        return [];
    const withoutSegments = { ...subject, [SEGMENTS_FIELD]: [] };
    const slugs = [];
    for (const definition of definitions) {
        if (matchesAudience(definition.expression, withoutSegments, { now, logger: QUIET_LOGGER })) {
            slugs.push(definition.slug);
        }
    }
    return slugs;
}
/** Segment names for a set of slugs, so a screen can show words rather than identifiers. */
export function namesForSlugs(definitions, slugs) {
    const bySlug = new Map(definitions.map((definition) => [definition.slug, definition.name]));
    return slugs.map((slug) => bySlug.get(slug) ?? slug);
}
