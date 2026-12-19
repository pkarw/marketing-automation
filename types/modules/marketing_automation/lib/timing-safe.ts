import { timingSafeEqual } from "node:crypto";
/**
 * Constant-time equality for secrets, HMACs and bearer tokens.
 *
 * `timingSafeEqual` throws when the buffers differ in length, and returning early on that
 * difference is itself a length oracle. Compare against a same-length dummy when the
 * lengths differ so the caller always pays for a full compare, then reject.
 */
export function timingSafeEqualBytes(left: Buffer, right: Buffer): boolean {
    if (left.length === 0 || right.length === 0)
        return false;
    if (left.length !== right.length) {
        timingSafeEqual(left, left);
        return false;
    }
    return timingSafeEqual(left, right);
}
export function timingSafeEqualText(left: string, right: string): boolean {
    return timingSafeEqualBytes(Buffer.from(left), Buffer.from(right));
}
