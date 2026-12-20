'use client';
import * as React from "react";
import { detectGuidedToursAvailability, resetGuidedToursAvailabilityCache } from "../lib/guidedToursClient.js";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
export function useGuidedToursAvailability() {
    const scopeVersion = useOrganizationScopeVersion();
    const [availability, setAvailability] = React.useState('unknown');
    React.useEffect(() => {
        resetGuidedToursAvailabilityCache();
        let cancelled = false;
        void detectGuidedToursAvailability().then((value) => {
            if (!cancelled)
                setAvailability(value);
        });
        return () => { cancelled = true; };
    }, [scopeVersion]);
    return availability;
}
