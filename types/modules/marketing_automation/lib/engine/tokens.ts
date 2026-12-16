import { createHmac, timingSafeEqual } from "node:crypto";
export type TrackingTokenPurpose = 'open' | 'click' | 'unsubscribe' | 'nps' | 'inbound';
export type BaseTokenClaims = {
    p: TrackingTokenPurpose;
    t: string;
    o: string;
    exp?: number;
};
export type OpenTokenClaims = BaseTokenClaims & {
    p: 'open';
    c: string;
    r: string;
    s: string;
    m?: string;
};
export type ClickTokenClaims = BaseTokenClaims & {
    p: 'click';
    c: string;
    r: string;
    s: string;
    m?: string;
    u: string;
};
export type UnsubscribeTokenClaims = BaseTokenClaims & {
    p: 'unsubscribe';
    c: string;
    r: string;
};
export type NpsTokenClaims = BaseTokenClaims & {
    p: 'nps';
    c: string;
    r: string;
    s: string;
    v: number;
};
export type InboundTokenClaims = BaseTokenClaims & {
    p: 'inbound';
    h: string;
};
export type TrackingTokenClaims = OpenTokenClaims | ClickTokenClaims | UnsubscribeTokenClaims | NpsTokenClaims | InboundTokenClaims;
function derivePurposeKey(masterSecret: string, purpose: TrackingTokenPurpose): Buffer {
    return createHmac('sha256', masterSecret).update(`marketing_automation:v1:${purpose}`).digest();
}
export function isSafeRedirectUrl(url: string): boolean {
    try {
        const parsed = new URL(url);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }
    catch {
        return false;
    }
}
/**
 * Resolves the tracking signing secret. Deliberately refuses JWT/session secrets.
 */
export function resolveTrackingSecret(env: NodeJS.ProcessEnv = process.env): string | null {
    const candidates = [
        env.OM_MARKETING_TRACKING_SECRET,
        env.TENANT_DATA_ENCRYPTION_FALLBACK_KEY,
        env.TENANT_DATA_ENCRYPTION_KEY,
    ];
    for (const candidate of candidates) {
        if (typeof candidate === 'string' && candidate.trim().length >= 16) {
            return candidate.trim();
        }
    }
    return null;
}
export function signTrackingToken<T extends TrackingTokenClaims>(claims: T, masterSecret: string): string {
    if (claims.p === 'click' && !isSafeRedirectUrl(claims.u)) {
        throw new Error('Click token destination URL must use http or https scheme');
    }
    const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
    const key = derivePurposeKey(masterSecret, claims.p);
    const signature = createHmac('sha256', key).update(payload).digest('base64url');
    return `${payload}.${signature}`;
}
export function verifyTrackingToken<T extends TrackingTokenClaims>(token: string, expectedPurpose: T['p'], masterSecret: string, now = new Date()): T | null {
    if (typeof token !== 'string')
        return null;
    const parts = token.split('.');
    if (parts.length !== 2)
        return null;
    const [payload, signature] = parts;
    if (!payload || !signature)
        return null;
    const key = derivePurposeKey(masterSecret, expectedPurpose);
    const expectedSig = createHmac('sha256', key).update(payload).digest();
    let providedSig: Buffer;
    try {
        providedSig = Buffer.from(signature, 'base64url');
    }
    catch {
        return null;
    }
    if (providedSig.length !== expectedSig.length || !timingSafeEqual(providedSig, expectedSig)) {
        return null;
    }
    let parsed: unknown;
    try {
        parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    }
    catch {
        return null;
    }
    if (!parsed || typeof parsed !== 'object')
        return null;
    const claims = parsed as Record<string, unknown>;
    if (claims.p !== expectedPurpose)
        return null;
    if (typeof claims.t !== 'string' || !claims.t || typeof claims.o !== 'string' || !claims.o)
        return null;
    if (typeof claims.exp === 'number' && claims.exp * 1000 < now.getTime())
        return null;
    if (expectedPurpose === 'click' && (typeof claims.u !== 'string' || !isSafeRedirectUrl(claims.u))) {
        return null;
    }
    return parsed as T;
}
