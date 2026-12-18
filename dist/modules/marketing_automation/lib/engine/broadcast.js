import { createHash } from "node:crypto";
export function batchDelayMs(index, batchSize, intervalSeconds) {
    if (!Number.isFinite(index) || index < 0)
        return 0;
    if (!Number.isFinite(batchSize) || batchSize <= 0)
        return 0;
    if (!Number.isFinite(intervalSeconds) || intervalSeconds <= 0)
        return 0;
    return Math.floor(index / batchSize) * intervalSeconds * 1000;
}
function wallClock(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso.trim());
    if (!match)
        return null;
    return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]), h: Number(match[4]), min: Number(match[5]) };
}
function offsetMinutes(instant, timeZone) {
    try {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone,
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        }).formatToParts(instant);
        const read = (type) => Number(parts.find((part) => part.type === type)?.value ?? '0');
        const asUtc = Date.UTC(read('year'), read('month') - 1, read('day'), read('hour'), read('minute'), read('second'));
        return Math.round((asUtc - instant.getTime()) / 60000);
    }
    catch {
        return 0;
    }
}
/** The UTC instant at which `iso`'s wall clock happens in `timeZone`. */
export function zonedWallClock(iso, timeZone) {
    const parts = wallClock(iso);
    if (!parts)
        return null;
    const utcGuess = Date.UTC(parts.y, parts.m - 1, parts.d, parts.h, parts.min);
    const first = offsetMinutes(new Date(utcGuess), timeZone);
    const adjusted = utcGuess - first * 60000;
    const second = offsetMinutes(new Date(adjusted), timeZone);
    return new Date(utcGuess - second * 60000);
}
/**
 * When this recipient should receive the broadcast.
 *
 * `scheduledAt` null is immediate. With `useRecipientTimezone`, the clock time in the timestamp is
 * read in the recipient's zone (or the fallback), not as a single UTC instant for the whole list.
 */
export function broadcastSendAt(input) {
    if (!input.scheduledAt)
        return input.now;
    if (!input.useRecipientTimezone) {
        const absolute = new Date(input.scheduledAt);
        return Number.isNaN(absolute.getTime()) ? input.now : absolute;
    }
    const zone = input.recipientTimezone?.trim() || input.fallbackTimezone || 'UTC';
    return zonedWallClock(input.scheduledAt, zone) ?? input.now;
}
function hashUnit(value) {
    const digest = createHash('sha256').update(value).digest();
    return digest.readUInt32BE(0) / 4294967296;
}
export function assignBroadcastBucket(input) {
    if (input.variants.length === 0)
        return { bucket: 'winner', variantId: null };
    if (input.winnerVariantId && input.variants.some((variant) => variant.id === input.winnerVariantId)) {
        return { bucket: 'winner', variantId: input.winnerVariantId };
    }
    const sample = Math.min(100, Math.max(0, input.samplePercent));
    const point = hashUnit(`broadcast:${input.subjectKey}`);
    if (point * 100 >= sample)
        return { bucket: 'holdout', variantId: null };
    const variantPoint = hashUnit(`variant:${input.subjectKey}`);
    const index = Math.min(input.variants.length - 1, Math.floor(variantPoint * input.variants.length));
    return { bucket: 'sample', variantId: input.variants[index]?.id ?? input.variants[0].id };
}
function rate(row, metric) {
    if (row.reached <= 0)
        return 0;
    const numerator = metric === 'open_rate' ? row.opens : metric === 'click_rate' ? row.clicks : row.conversions;
    return numerator / row.reached;
}
/**
 * The variant a tie names.
 *
 * `variant_a` is the first authored variant, `variant_b` the second. An id that matches a variant
 * is used as itself, so a merchant can also point the tie at a specific id.
 */
export function tieBreakVariant(variants, tieBreaker) {
    if (variants.length === 0)
        return null;
    const named = tieBreaker?.trim() || 'variant_a';
    const explicit = variants.find((variant) => variant.id === named);
    if (explicit)
        return explicit.id;
    const letter = /^variant_([a-z])$/.exec(named);
    if (letter) {
        const index = letter[1].charCodeAt(0) - 97;
        return variants[index]?.id ?? variants[0].id;
    }
    return variants[0].id;
}
export function pickBroadcastWinner(input) {
    if (!input.windowElapsed || input.variants.length === 0)
        return { ready: false, winnerId: null, tied: false };
    const scored = input.variants.map((variant) => {
        const row = input.rates.find((entry) => entry.variantId === variant.id);
        return { id: variant.id, rate: row ? rate(row, input.metric) : 0 };
    });
    const best = Math.max(...scored.map((entry) => entry.rate));
    const leaders = scored.filter((entry) => entry.rate === best);
    if (leaders.length === 1)
        return { ready: true, winnerId: leaders[0].id, tied: false };
    return { ready: true, winnerId: tieBreakVariant(input.variants, input.tieBreaker), tied: true };
}
