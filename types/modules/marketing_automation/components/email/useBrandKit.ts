'use client';
import * as React from "react";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { DEFAULT_BRAND_KIT, type BrandKit } from "../../lib/email/schema.js";
/** The tenant brand kit, so every email studio shares one source. */
export function useBrandKit(): BrandKit {
    const [kit, setKit] = React.useState<BrandKit>(DEFAULT_BRAND_KIT);
    React.useEffect(() => {
        void apiCall<{
            kit?: BrandKit;
        }>('/api/marketing_automation/brand-kit').then((result) => {
            if (result.ok && result.result?.kit)
                setKit(result.result.kit);
        });
    }, []);
    return kit;
}
