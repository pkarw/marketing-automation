import { hashForLookup, lookupHashCandidates } from "@open-mercato/shared/lib/encryption/aes";
/**
 * Host `TenantDataEncryptionSubscriber` writes `normalized_email_hash` with
 * `hashForLookup(serialized)` and no custom context. Lookups must use the same
 * context-free digest or encrypted tenants cannot find list members or form submissions.
 */
export function normalizeMarketingEmail(email: string): string {
    return email.trim().toLowerCase();
}
export function marketingEmailLookupHash(email: string): string {
    return hashForLookup(normalizeMarketingEmail(email));
}
export function marketingEmailLookupCandidates(email: string): string[] {
    return lookupHashCandidates(normalizeMarketingEmail(email));
}
export const marketingEmailHash = marketingEmailLookupHash;
export const marketingEmailHashCandidates = marketingEmailLookupCandidates;
export const emailHash = marketingEmailLookupHash;
