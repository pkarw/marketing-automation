import { createCredentialsService, eraseIntegrationCredentials } from "@open-mercato/core/modules/integrations/lib/credentials-service";
export function migrationIntegrationId(provider, organizationId) {
    return `marketing_automation.migration.${provider}.${organizationId}`;
}
export async function saveMigrationApiKey(em, scope, provider, apiKey) {
    const integrationId = migrationIntegrationId(provider, scope.organizationId);
    const service = createCredentialsService(em, null);
    await service.save(integrationId, { apiKey }, scope);
    return integrationId;
}
export async function readMigrationApiKey(em, scope, provider) {
    const integrationId = migrationIntegrationId(provider, scope.organizationId);
    const service = createCredentialsService(em, null);
    const raw = await service.getRaw(integrationId, scope);
    const key = raw && typeof raw === 'object' ? raw.apiKey : null;
    return typeof key === 'string' && key.length > 0 ? key : null;
}
export async function eraseMigrationApiKey(em, scope, provider) {
    return eraseIntegrationCredentials(em, migrationIntegrationId(provider, scope.organizationId), scope);
}
export async function savePoolReputationCredentials(em, scope, poolId, input) {
    const service = createCredentialsService(em, null);
    let postmasterCredentialRef = null;
    let sndsCredentialRef = null;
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
