import { createHash } from "node:crypto";
/**
 * Paid-audience hashing. Meta, Google and LinkedIn all want SHA-256 of a
 * normalized identifier. Normalization happens before the digest; the digest
 * itself is never reversed.
 */
export function normalizeAdEmail(email: string): string {
    return email.trim().toLowerCase();
}
export function normalizeAdPhone(phone: string): string {
    const digits = phone.replace(/[^\d+]/g, '');
    if (digits.startsWith('+'))
        return digits;
    return digits.replace(/^00/, '+');
}
export function sha256Hex(value: string): string {
    return createHash('sha256').update(value, 'utf8').digest('hex');
}
export function hashAdEmail(email: string): string {
    return sha256Hex(normalizeAdEmail(email));
}
export function hashAdPhone(phone: string): string {
    return sha256Hex(normalizeAdPhone(phone));
}
export type AdSyncFunnel = {
    inSegment: number;
    withAdsConsent: number;
    afterExclusions: number;
    toSend: number;
};
export function emptyFunnel(): AdSyncFunnel {
    return { inSegment: 0, withAdsConsent: 0, afterExclusions: 0, toSend: 0 };
}
