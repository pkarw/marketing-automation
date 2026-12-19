import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingBrandKit } from "../data/entities.js";
import { readCapabilities } from "./capabilities.js";
import { COMMUNICATION_CHANNELS, SALES_CHANNELS } from "./external/tables.js";
import type { SubjectScope } from "./scope.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type BrandMapping = {
    salesChannelId: string;
    name: string;
    code: string | null;
    websiteUrl: string | null;
    isActive: boolean;
    brandKitId: string | null;
    brandKitName: string | null;
    communicationChannelId: string | null;
    communicationChannelName: string | null;
};
export async function listBrandMappings(em: EntityManager, scope: SubjectScope): Promise<{
    channels: BrandMapping[];
    communicationChannels: Array<{
        id: string;
        displayName: string;
        providerKey: string;
    }>;
    switcherVisible: boolean;
    brandKits: Array<{
        id: string;
        name: string;
        salesChannelId: string | null;
    }>;
}> {
    const capabilities = await readCapabilities(em);
    if (!capabilities.sales_channels) {
        return { channels: [], communicationChannels: [], switcherVisible: false, brandKits: [] };
    }
    const channels = await em.getConnection().execute<Array<{
        id: string;
        name: string;
        code: string | null;
        website_url: string | null;
        is_active: boolean;
    }>>(`select id, name, code, website_url, is_active
       from ${SALES_CHANNELS}
      where tenant_id = ? and organization_id = ? and deleted_at is null
      order by name asc`, [scope.tenantId, scope.organizationId]);
    let communicationChannels: Array<{
        id: string;
        displayName: string;
        providerKey: string;
    }> = [];
    if (capabilities.communication_channels) {
        const rows = await em.getConnection().execute<Array<{
            id: string;
            display_name: string;
            provider_key: string;
        }>>(`select id, display_name, provider_key from ${COMMUNICATION_CHANNELS}
        where tenant_id = ? and (organization_id = ? or organization_id is null)`, [scope.tenantId, scope.organizationId]);
        communicationChannels = (rows ?? []).map((row) => ({
            id: row.id,
            displayName: row.display_name,
            providerKey: row.provider_key,
        }));
    }
    const kits = await findWithDecryption(em, MarketingBrandKit, scope, undefined, scope);
    const kitByChannel = new Map(kits.map((kit) => [kit.salesChannelId ?? '', kit]));
    const kitName = (kit: MarketingBrandKit | undefined, fallback: string) => {
        const footer = (kit?.kit as {
            footer?: {
                companyLine?: string;
            };
        } | undefined)?.footer?.companyLine;
        return (footer && footer.trim()) || fallback;
    };
    const mapped = (channels ?? []).map((channel) => {
        const kit = kitByChannel.get(channel.id) ?? kitByChannel.get('');
        return {
            salesChannelId: channel.id,
            name: channel.name,
            code: channel.code,
            websiteUrl: channel.website_url,
            isActive: channel.is_active !== false,
            brandKitId: kit?.id ?? null,
            brandKitName: kit ? kitName(kit, channel.name) : null,
            communicationChannelId: communicationChannels[0]?.id ?? null,
            communicationChannelName: communicationChannels[0]?.displayName ?? null,
        };
    });
    return {
        channels: mapped,
        communicationChannels,
        switcherVisible: mapped.filter((row) => row.isActive).length > 1,
        brandKits: kits.map((kit) => ({
            id: kit.id,
            name: kitName(kit, kit.salesChannelId ? 'Brand kit' : 'Default brand kit'),
            salesChannelId: kit.salesChannelId ?? null,
        })),
    };
}
