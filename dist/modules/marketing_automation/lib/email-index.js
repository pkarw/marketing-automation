import { createHash, createHmac } from "node:crypto";
import { findPeopleByAddresses } from "@open-mercato/core/modules/customers/lib/findPeopleByAddresses";
import { MarketingEmailIndex } from "../data/entities.js";
import { isErasedSubject } from "./gdpr.js";
import { resolveTrackingSecret, resolveTrackingSecrets } from "./tracking/secret.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * A module-local blind index of email to customer.
 *
 * Open Mercato's `findPeopleByAddresses` decrypts at most 500 rows, so a shop larger than that
 * cannot resolve an inbound address. The HMAC lives here, scoped to the tenant, and is derived
 * with the same domain-separated key the inbound signer uses — a different label, so an inbound
 * token is not an email lookup and the reverse. Rotation accepts the previous secret on read
 * and writes only the current one.
 */
const KEY_LABEL = 'marketing_automation:email-index:v1';
export function normalizeEmail(email) {
    return email.trim().toLowerCase();
}
function signingKey(secret) {
    return createHash('sha256').update(`${secret}\u0000${KEY_LABEL}`).digest();
}
export function computeEmailHmac(email, secret) {
    return createHmac('sha256', signingKey(secret)).update(normalizeEmail(email)).digest('hex');
}
export function emailIndexSecrets(env = process.env) {
    return resolveTrackingSecrets(env);
}
export function currentEmailIndexSecret(env = process.env) {
    return resolveTrackingSecret(env);
}
async function hmacsFor(email, secrets) {
    const out = [];
    for (const secret of secrets) {
        const hmac = computeEmailHmac(email, secret);
        if (!out.includes(hmac))
            out.push(hmac);
    }
    return out;
}
export async function upsertEmailIndex(em, scope, subjectEntityId, email, secret = currentEmailIndexSecret() ?? '') {
    if (!secret || !normalizeEmail(email))
        return;
    const emailHmac = computeEmailHmac(email, secret);
    const existing = await findOneWithDecryption(em, MarketingEmailIndex, { ...scope, emailHmac, subjectEntityId }, undefined, scope);
    if (existing) {
        existing.updatedAt = new Date();
        await em.flush();
        return;
    }
    // Drop a previous address for this subject before inserting, so a changed email does not
    // keep resolving. Unlinked rows (null subject) are erasure tombstones and are left alone.
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    await em.nativeUpdate(MarketingEmailIndex, { ...scope, subjectEntityId }, { subjectEntityId: null });
    const row = em.create(MarketingEmailIndex, {
        ...scope,
        emailHmac,
        subjectEntityId,
    });
    em.persist(row);
    await em.flush();
}
/** Unlink, do not delete. Erasure keeps the row and drops the person it pointed at. */
export async function removeEmailIndexForSubject(em, scope, subjectEntityId) {
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    return em.nativeUpdate(MarketingEmailIndex, { ...scope, subjectEntityId }, { subjectEntityId: null });
}
export async function findSubjectByEmailWithIndex(em, scope, email, options = {}) {
    const normalized = normalizeEmail(email);
    if (!normalized)
        return null;
    const secrets = options.secrets ?? emailIndexSecrets();
    const findPeople = options.findPeople ?? findPeopleByAddresses;
    if (secrets.length > 0) {
        const candidates = await hmacsFor(normalized, secrets);
        if (candidates.length > 0) {
            const rows = await findWithDecryption(em, MarketingEmailIndex, {
                ...scope,
                emailHmac: { $in: candidates },
                subjectEntityId: { $ne: null },
            }, { limit: 5 }, scope);
            for (const row of rows) {
                if (!row.subjectEntityId)
                    continue;
                if (await isErasedSubject(em, row.subjectEntityId, scope)) {
                    await removeEmailIndexForSubject(em, scope, row.subjectEntityId);
                    continue;
                }
                return row.subjectEntityId;
            }
        }
    }
    const matches = await findPeople(em, [normalized], scope.tenantId, scope.organizationId);
    const found = matches[0];
    if (!found)
        return null;
    if (await isErasedSubject(em, found.id, scope))
        return null;
    const secret = secrets[0] ?? currentEmailIndexSecret();
    if (secret)
        await upsertEmailIndex(em, scope, found.id, normalized, secret);
    return found.id;
}
