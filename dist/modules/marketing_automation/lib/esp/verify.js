import { createHmac, timingSafeEqual } from "node:crypto";
export function verifyHmacSha256(secret, body, signature) {
    if (!secret || !signature)
        return false;
    const expected = createHmac('sha256', secret).update(body).digest('hex');
    const given = signature.replace(/^sha256=/, '').trim();
    const a = Buffer.from(expected);
    const b = Buffer.from(given);
    if (a.length !== b.length)
        return false;
    return timingSafeEqual(a, b);
}
export function providerSecret(provider) {
    const key = `OM_MARKETING_ESP_${provider.toUpperCase()}_SECRET`;
    const value = process.env[key];
    return value && value.trim() ? value : null;
}
