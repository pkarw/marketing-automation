import type { EmailBlock, EmailDocumentV1 } from "./email/schema.js";
import { collectProductCardIds, decideStockGuardrail } from "./engine/stock-guardrail.js";
import { resolveAvailabilityBatch } from "./availability.js";
import { availabilityItemKey } from "@open-mercato/shared/lib/availability";
export async function applyStockGuardrails(document: EmailDocumentV1, scope: {
    tenantId: string;
    organizationId: string;
}, container?: {
    resolve: <T>(name: string) => T;
} | null): Promise<{
    document: EmailDocumentV1;
    skipEmail: boolean;
}> {
    const items = collectProductCardIds(document);
    if (items.length === 0)
        return { document, skipEmail: false };
    const availability = await resolveAvailabilityBatch(scope, items.map((item) => ({
        catalogProductId: item.productId,
        catalogVariantId: item.variantId,
    })), { bypassCache: true, container: container ?? null });
    let skipEmail = false;
    const sections = document.sections.map((section) => ({
        ...section,
        columns: section.columns.map((column) => ({
            ...column,
            blocks: column.blocks.flatMap((block): EmailBlock[] => {
                if (block.type !== 'product_card')
                    return [block];
                const key = availabilityItemKey({ catalogProductId: block.productId ?? '', catalogVariantId: block.variantId });
                const fallbacks = (block.stockGuardrail?.fallbackProductIds ?? []).map((productId) => ({
                    productId,
                    availability: availability[availabilityItemKey({ catalogProductId: productId, catalogVariantId: null })] ?? null,
                }));
                const decision = decideStockGuardrail(block, availability[key] ?? null, fallbacks);
                if (decision.action === 'skip_email') {
                    skipEmail = true;
                    return [];
                }
                if (decision.action === 'hide')
                    return [];
                if (decision.action === 'substitute') {
                    return [{ ...block, productId: decision.productId, title: block.title }];
                }
                if (decision.badge) {
                    return [{ ...block, title: `${block.title} · ${decision.badge}` }];
                }
                return [block];
            }),
        })),
    }));
    return { document: { ...document, sections }, skipEmail };
}
