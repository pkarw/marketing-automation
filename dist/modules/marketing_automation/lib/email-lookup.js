import { hashForLookup, lookupHashCandidates } from "@open-mercato/shared/lib/encryption/aes";
/** Shared lookup context so list members, form submissions and suppressions hash the same address identically. */
export const MARKETING_EMAIL_LOOKUP_CONTEXT = 'marketing_automation:email';
export function normalizeMarketingEmail(email) {
    return email.trim().toLowerCase();
}
export function marketingEmailHash(email) {
    return hashForLookup(normalizeMarketingEmail(email), MARKETING_EMAIL_LOOKUP_CONTEXT);
}
export function marketingEmailHashCandidates(email) {
    return lookupHashCandidates(normalizeMarketingEmail(email), MARKETING_EMAIL_LOOKUP_CONTEXT);
}
