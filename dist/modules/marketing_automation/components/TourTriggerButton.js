'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { startGuidedTour } from "../lib/guidedToursClient.js";
import { useGuidedToursAvailability } from "./useGuidedToursAvailability.js";
export function TourTriggerButton({ tourId }) {
    const t = useT();
    const availability = useGuidedToursAvailability();
    if (availability !== 'available')
        return null;
    return (_jsx(Button, { type: "button", variant: "ghost", size: "sm", onClick: () => startGuidedTour(tourId), children: t('marketing_automation.tours.trigger', 'Guide') }));
}
