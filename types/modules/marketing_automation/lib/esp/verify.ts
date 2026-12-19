import { createHmac } from "node:crypto";
import { timingSafeEqualBytes } from "../timing-safe.js";
export function verifyHmacSha256(secret: string, body: string, signature: string | null): boolean {
    if (!secret || !signature)
        return false;
    const expected = createHmac('sha256', secret).update(body).digest('hex');
    const given = signature.replace(/^sha256=/, '').trim();
    return timingSafeEqualBytes(Buffer.from(expected), Buffer.from(given));
}
export function providerSecret(provider: string): string | null {
    const key = `OM_MARKETING_ESP_${provider.toUpperCase()}_SECRET`;
    const value = process.env[key];
    return value && value.trim() ? value : null;
}
