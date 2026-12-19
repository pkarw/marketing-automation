import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingBrandKit } from "../../data/entities.js";
import { DEFAULT_BRAND_KIT, brandKitSchema, type BrandKit } from "./schema.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * The brand kit a live send and a preview both read.
 *
 * A missing row, or a row written by an older shape, falls back to the built-in kit so a send
 * still has colors. The same function is what preview, render and test send call, so those
 * screens cannot drift from the message that actually goes out.
 */
export async function loadScopedBrandKit(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}): Promise<BrandKit> {
    const row = await findOneWithDecryption(em, MarketingBrandKit, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
    }, undefined, { tenantId: scope.tenantId, organizationId: scope.organizationId });
    const parsed = brandKitSchema.safeParse(row?.kit);
    return parsed.success ? parsed.data : DEFAULT_BRAND_KIT;
}
