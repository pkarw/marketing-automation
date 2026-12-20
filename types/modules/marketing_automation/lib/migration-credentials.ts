import type { EntityManager } from "@mikro-orm/postgresql";
import { createCredentialsService, eraseIntegrationCredentials } from "@open-mercato/core/modules/integrations/lib/credentials-service";
import type { MarketingScope } from "./v012-scope.js";
export function migrationIntegrationId(provider: string, organizationId: string): string {
    return `marketing_automation.migration.${provider}.${organizationId}`;
}
export async function saveMigrationApiKey(em: EntityManager, scope: MarketingScope, provider: string, apiKey: string): Promise<string> {
    const integrationId = migrationIntegrationId(provider, scope.organizationId);
    const service = createCredentialsService(em, null);
    await service.save(integrationId, { apiKey }, scope);
    return integrationId;
}
export async function readMigrationApiKey(em: EntityManager, scope: MarketingScope, provider: string): Promise<string | null> {
    const integrationId = migrationIntegrationId(provider, scope.organizationId);
    const service = createCredentialsService(em, null);
    const raw = await service.getRaw(integrationId, scope);
    const key = raw && typeof raw === 'object' ? (raw as {
        apiKey?: unknown;
    }).apiKey : null;
    return typeof key === 'string' && key.length > 0 ? key : null;
}
export async function eraseMigrationApiKey(em: EntityManager, scope: MarketingScope, provider: string): Promise<boolean> {
    return eraseIntegrationCredentials(em, migrationIntegrationId(provider, scope.organizationId), scope);
}
export async function savePoolReputationCredentials(em: EntityManager, scope: MarketingScope, poolId: string, input: {
    postmasterToken?: string;
    sndsKey?: string;
}): Promise<{
    postmasterCredentialRef: string | null;
    sndsCredentialRef: string | null;
}> {
    const service = createCredentialsService(em, null);
    let postmasterCredentialRef: string | null = null;
    let sndsCredentialRef: string | null = null;
    if (input.postmasterToken) {
        postmasterCredentialRef = `marketing_automation.postmaster.${poolId}`;
        await service.save(postmasterCredentialRef, { token: input.postmasterToken }, scope);
    }
    if (input.sndsKey) {
        sndsCredentialRef = `marketing_automation.snds.${poolId}`;
        await service.save(sndsCredentialRef, { key: input.sndsKey }, scope);
    }
    return { postmasterCredentialRef, sndsCredentialRef };
}
