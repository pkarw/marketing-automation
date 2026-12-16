import { createHash, createHmac, timingSafeEqual } from "node:crypto";
/** Bumped only if the claim shape changes; an old token then stops verifying rather than misreading. */
export const TRACKING_TOKEN_VERSION = 1;
/**
 * Domain separation.
 *
 * The signing key is derived from the configured secret with a purpose label, so a tracking token
 * can never be confused for — or forged from — anything else signed with the same secret.
 */
const KEY_LABEL = 'marketing_automation:tracking:v1';
function signingKey(secret) {
    return createHash('sha256').update(`${secret}\u0000${KEY_LABEL}`).digest();
}
function base64url(input) {
    return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/**
 * The shape our own encoder produces, and the ONLY shape accepted back.
 *
 * `Buffer.from(…, 'base64')` is lenient: it stops at `=` and silently discards everything after it, so a valid
 * signature followed by `=` and arbitrary text decodes to the same bytes and verifies. That made the signature
 * an unbounded slot for attacker-controlled characters — which is a forgery primitive wherever a token is
 * echoed or parsed downstream. Canonical-form checking closes it for every consumer at once.
 */
const CANONICAL_BASE64URL = /^[A-Za-z0-9_-]+$/;
function fromBase64url(input) {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(padded, 'base64');
}
function toWire(claims) {
    const wire = {
        v: TRACKING_TOKEN_VERSION,
        t: claims.tenantId,
        o: claims.organizationId,
        c: claims.campaignId,
        r: claims.runId,
        s: claims.stepId,
        p: claims.purpose,
    };
    if (claims.target)
        wire.u = claims.target;
    return wire;
}
export function signTrackingToken(claims, secret) {
    const body = base64url(JSON.stringify(toWire(claims)));
    const signature = base64url(createHmac('sha256', signingKey(secret)).update(body).digest());
    return `${body}.${signature}`;
}
/**
 * Verifies a token and returns its claims, or null.
 *
 * Null for every reason a token can be unusable — tampered, wrong secret, wrong version, malformed
 * — because the caller's behaviour is the same in all of them and telling them apart in a public
 * response would only help somebody probing.
 */
/**
 * Verifies against ANY configured secret, so a key rotation does not break links already in inboxes.
 *
 * Tried in order, current first, which means the common case costs exactly one HMAC. See
 * `resolveTrackingSecrets` for why a token cannot simply be re-minted instead.
 */
export function verifyTrackingTokenWithAny(token, secrets) {
    for (const secret of secrets) {
        const claims = verifyTrackingToken(token, secret);
        if (claims)
            return claims;
    }
    return null;
}
export function verifyTrackingToken(token, secret) {
    const parts = token.split('.');
    if (parts.length !== 2)
        return null;
    const [body, signature] = parts;
    if (!body || !signature)
        return null;
    // Both halves must be canonical base64url. Without this a trailing `=` plus anything at all still verifies.
    if (!CANONICAL_BASE64URL.test(body) || !CANONICAL_BASE64URL.test(signature))
        return null;
    const expected = createHmac('sha256', signingKey(secret)).update(body).digest();
    const provided = fromBase64url(signature);
    /**
     * Re-encoded and compared as a STRING, which is what makes the check exact.
     *
     * The alphabet test above stops a trailing `=` and anything after it, but base64 of 32 bytes spends 43
     * characters on 258 bits: the last character carries two unused bits, so four different strings decode to the
     * same signature. Round-tripping admits exactly one spelling — the one we mint.
     */
    if (base64url(provided) !== signature)
        return null;
    // Length has to match before `timingSafeEqual`, which throws on a mismatch.
    if (provided.length !== expected.length)
        return null;
    if (!timingSafeEqual(provided, expected))
        return null;
    let wire;
    try {
        wire = JSON.parse(fromBase64url(body).toString('utf8'));
    }
    catch {
        return null;
    }
    if (wire?.v !== TRACKING_TOKEN_VERSION)
        return null;
    if (wire.p !== 'open' && wire.p !== 'click' && wire.p !== 'unsubscribe' && wire.p !== 'survey')
        return null;
    for (const value of [wire.t, wire.o, wire.c, wire.r, wire.s]) {
        if (typeof value !== 'string' || !value)
            return null;
    }
    if (wire.u !== undefined && typeof wire.u !== 'string')
        return null;
    return {
        tenantId: wire.t,
        organizationId: wire.o,
        campaignId: wire.c,
        runId: wire.r,
        stepId: wire.s,
        purpose: wire.p,
        target: wire.u,
    };
}
/**
 * Whether a click target may be redirected to.
 *
 * The signature proves WE minted the target, not that it is safe: an author writes the links, and a
 * `javascript:` or `data:` href in a campaign body would otherwise become a signed redirect that
 * looks like it came from the shop. Checked again at redirect time rather than only at signing time,
 * because the check is the cheap half and the consequence of skipping it is an XSS vector.
 */
export function isSafeRedirectTarget(target) {
    if (!target)
        return false;
    try {
        const url = new URL(target);
        return url.protocol === 'http:' || url.protocol === 'https:';
    }
    catch {
        return false;
    }
}
