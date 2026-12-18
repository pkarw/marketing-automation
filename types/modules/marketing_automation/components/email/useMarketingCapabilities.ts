'use client';
import * as React from "react";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
export type MarketingCapabilities = {
    hasCatalog: boolean;
    hasAttachments: boolean;
};
const EMPTY: MarketingCapabilities = { hasCatalog: false, hasAttachments: false };
/**
 * Whether this installation can search the catalog and store uploads.
 *
 * Loaded once inside Email Studio, so a parent that forgets the props still gets the product
 * picker and the attachment drop zone when the host actually has them.
 */
export function useMarketingCapabilities(): MarketingCapabilities {
    const [flags, setFlags] = React.useState<MarketingCapabilities>(EMPTY);
    React.useEffect(() => {
        void apiCall<{
            capabilities?: {
                hasCatalog?: boolean;
                catalog?: boolean;
                hasAttachments?: boolean;
            };
        }>('/api/marketing_automation/palette').then((result) => {
            const capabilities = result.ok ? result.result?.capabilities : undefined;
            if (!capabilities)
                return;
            setFlags({
                hasCatalog: capabilities.hasCatalog === true || capabilities.catalog === true,
                hasAttachments: capabilities.hasAttachments === true,
            });
        });
    }, []);
    return flags;
}
