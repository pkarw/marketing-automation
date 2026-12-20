import { createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createCredentialsService } from "@open-mercato/core/modules/integrations/lib/credentials-service";
import type { MarketingScope } from "./v100-scope.js";
export function whatsappIntegrationId(organizationId: string, salesChannelId?: string | null): string {
    return `marketing_automation.whatsapp.${organizationId}.${salesChannelId ?? 'default'}`;
}
export function webPushIntegrationId(organizationId: string, salesChannelId?: string | null): string {
    return `marketing_automation.web_push.${organizationId}.${salesChannelId ?? 'default'}`;
}
export function webhookSigningIntegrationId(organizationId: string): string {
    return `marketing_automation.webhook_signing.${organizationId}`;
}
export function maskSecret(value: string | null | undefined): string | null {
    if (!value)
        return null;
    const tail = value.slice(-4);
    return `••••••••${tail}`;
}
export function generateVerifyToken(): string {
    return randomBytes(24).toString('hex');
}
export function generateVapidKeys(): {
    publicKey: string;
    privateKey: string;
} {
    const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    return {
        publicKey: pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url'),
        privateKey: pair.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64url'),
    };
}
export async function saveWhatsappCredentials(em: EntityManager, scope: MarketingScope, input: {
    salesChannelId?: string | null;
    wabaId: string;
    phoneNumberId: string;
    accessToken: string;
    appSecret: string;
    verifyToken: string;
}): Promise<string> {
    const integrationId = whatsappIntegrationId(scope.organizationId, input.salesChannelId);
    const service = createCredentialsService(em, null);
    await service.save(integrationId, {
        wabaId: input.wabaId,
        phoneNumberId: input.phoneNumberId,
        accessToken: input.accessToken,
        appSecret: input.appSecret,
        verifyToken: input.verifyToken,
    }, scope);
    return integrationId;
}
export async function readWhatsappCredentials(em: EntityManager, scope: MarketingScope, salesChannelId?: string | null): Promise<{
    wabaId: string;
    phoneNumberId: string;
    accessToken: string;
    appSecret: string;
    verifyToken: string;
} | null> {
    const service = createCredentialsService(em, null);
    const raw = await service.getRaw(whatsappIntegrationId(scope.organizationId, salesChannelId), scope);
    if (!raw || typeof raw !== 'object')
        return null;
    const row = raw as Record<string, unknown>;
    if (typeof row.accessToken !== 'string' || typeof row.phoneNumberId !== 'string')
        return null;
    return {
        wabaId: typeof row.wabaId === 'string' ? row.wabaId : '',
        phoneNumberId: row.phoneNumberId,
        accessToken: row.accessToken,
        appSecret: typeof row.appSecret === 'string' ? row.appSecret : '',
        verifyToken: typeof row.verifyToken === 'string' ? row.verifyToken : '',
    };
}
export async function saveWebPushCredentials(em: EntityManager, scope: MarketingScope, input: {
    salesChannelId?: string | null;
    mailto: string;
    publicKey: string;
    privateKey: string;
    serviceWorker: boolean;
}): Promise<string> {
    const integrationId = webPushIntegrationId(scope.organizationId, input.salesChannelId);
    const service = createCredentialsService(em, null);
    await service.save(integrationId, input, scope);
    return integrationId;
}
export async function readWebPushCredentials(em: EntityManager, scope: MarketingScope, salesChannelId?: string | null): Promise<{
    mailto: string;
    publicKey: string;
    privateKey: string;
    serviceWorker: boolean;
} | null> {
    const service = createCredentialsService(em, null);
    const raw = await service.getRaw(webPushIntegrationId(scope.organizationId, salesChannelId), scope);
    if (!raw || typeof raw !== 'object')
        return null;
    const row = raw as Record<string, unknown>;
    if (typeof row.privateKey !== 'string' || typeof row.publicKey !== 'string')
        return null;
    return {
        mailto: typeof row.mailto === 'string' ? row.mailto : '',
        publicKey: row.publicKey,
        privateKey: row.privateKey,
        serviceWorker: row.serviceWorker === true,
    };
}
export async function saveWebhookSigningSecret(em: EntityManager, scope: MarketingScope, secret: string): Promise<string> {
    const integrationId = webhookSigningIntegrationId(scope.organizationId);
    const service = createCredentialsService(em, null);
    await service.save(integrationId, { secret }, scope);
    return integrationId;
}
export async function readWebhookSigningSecret(em: EntityManager, scope: MarketingScope): Promise<string | null> {
    const service = createCredentialsService(em, null);
    const raw = await service.getRaw(webhookSigningIntegrationId(scope.organizationId), scope);
    const secret = raw && typeof raw === 'object' ? (raw as {
        secret?: unknown;
    }).secret : null;
    return typeof secret === 'string' && secret.length > 0 ? secret : null;
}
export function checksumManifest(value: unknown): string {
    return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
