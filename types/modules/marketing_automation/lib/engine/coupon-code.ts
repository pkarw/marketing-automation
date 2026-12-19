import { generateReferralCode } from "./referral-code.js";
/**
 * Defaults shared by the journey inspector and the issue step.
 *
 * A mismatch here is how a marketer sees "48 hours" on the canvas and the engine issues a code
 * that never expires. One object, imported by both sides.
 */
export const ISSUE_PROMOTION_CODE_DEFAULTS = {
    prefix: '',
    randomLength: 6 as 5 | 6 | 8,
    expiresInMinutes: 48 * 60,
    maxUsesPerCustomer: 1,
    dedupe: true,
    exhaustedPolicy: 'skip' as 'skip' | 'stop',
};
export const COUPON_RANDOM_LENGTHS = [5, 6, 8] as const;
export function normalizeCouponPrefix(prefix: string): string {
    return prefix.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
}
export function previewCouponCode(prefix: string, randomLength: number, sample = '8K4P9M'): string {
    const clean = normalizeCouponPrefix(prefix);
    const body = sample.slice(0, Math.max(5, Math.min(8, randomLength)));
    return clean ? `${clean}${clean.endsWith('-') ? '' : '-'}${body}`.replace(/--+/g, '-') : body;
}
export function generateCouponCode(prefix: string, randomLength: number, randomBytes: (size: number) => Uint8Array): string {
    const length = COUPON_RANDOM_LENGTHS.includes(randomLength as 5 | 6 | 8) ? randomLength : 6;
    const body = generateReferralCode(randomBytes).slice(0, length);
    const clean = normalizeCouponPrefix(prefix);
    if (!clean)
        return body;
    return `${clean}${clean.endsWith('-') ? '' : '-'}${body}`;
}
export function couponExpiresAt(now: Date, expiresInMinutes: number, promotionEndsAt: Date | null): Date {
    const issued = new Date(now.getTime() + Math.max(1, expiresInMinutes) * 60000);
    if (promotionEndsAt && promotionEndsAt.getTime() < issued.getTime())
        return promotionEndsAt;
    return issued;
}
