import { createHash } from "node:crypto";
/**
 * Paid-audience hashing. Meta, Google and LinkedIn all want SHA-256 of a
 * normalized identifier. Normalization happens before the digest; the digest
 * itself is never reversed.
 */
export function normalizeAdEmail(email) {
    return email.trim().toLowerCase();
}
export function normalizeAdPhone(phone) {
    const digits = phone.replace(/[^\d+]/g, '');
    if (digits.startsWith('+'))
        return digits;
    return digits.replace(/^00/, '+');
}
export function sha256Hex(value) {
    return createHash('sha256').update(value, 'utf8').digest('hex');
}
export function hashAdEmail(email) {
    return sha256Hex(normalizeAdEmail(email));
}
export function hashAdPhone(phone) {
    return sha256Hex(normalizeAdPhone(phone));
}
export function emptyFunnel() {
    return { inSegment: 0, withAdsConsent: 0, afterExclusions: 0, toSend: 0 };
}
