import { generateReferralCode } from "./referral-code.js";
/**
 * Defaults shared by the journey inspector and the issue step.
 *
 * A mismatch here is how a marketer sees "48 hours" on the canvas and the engine issues a code
 * that never expires. One object, imported by both sides.
 */
export const ISSUE_PROMOTION_CODE_DEFAULTS = {
    prefix: '',
    randomLength: 6,
    expiresInMinutes: 48 * 60,
    maxUsesPerCustomer: 1,
    dedupe: true,
    exhaustedPolicy: 'skip',
};
export const COUPON_RANDOM_LENGTHS = [5, 6, 8];
export function normalizeCouponPrefix(prefix) {
    return prefix.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
}
export function previewCouponCode(prefix, randomLength, sample = '8K4P9M') {
    const clean = normalizeCouponPrefix(prefix);
    const body = sample.slice(0, Math.max(5, Math.min(8, randomLength)));
    return clean ? `${clean}${clean.endsWith('-') ? '' : '-'}${body}`.replace(/--+/g, '-') : body;
}
export function generateCouponCode(prefix, randomLength, randomBytes) {
    const length = COUPON_RANDOM_LENGTHS.includes(randomLength) ? randomLength : 6;
    const body = generateReferralCode(randomBytes).slice(0, length);
    const clean = normalizeCouponPrefix(prefix);
    if (!clean)
        return body;
    return `${clean}${clean.endsWith('-') ? '' : '-'}${body}`;
}
export function couponExpiresAt(now, expiresInMinutes, promotionEndsAt) {
    const issued = new Date(now.getTime() + Math.max(1, expiresInMinutes) * 60000);
    if (promotionEndsAt && promotionEndsAt.getTime() < issued.getTime())
        return promotionEndsAt;
    return issued;
}
