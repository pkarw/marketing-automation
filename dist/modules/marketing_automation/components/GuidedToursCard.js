'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { openGuidedToursDialog, startGuidedTour } from "../lib/guidedToursClient.js";
import { useGuidedToursAvailability } from "./useGuidedToursAvailability.js";
const TOURS = [
    { id: 'marketing_automation.channel-setup', titleKey: 'marketing_automation.tours.channelSetup.title', href: '/backend/marketing/channels' },
    { id: 'marketing_automation.segments', titleKey: 'marketing_automation.tours.segments.title', href: '/backend/marketing/segments' },
    { id: 'marketing_automation.campaigns-journey', titleKey: 'marketing_automation.tours.campaignsJourney.title', href: '/backend/marketing/campaigns' },
    { id: 'marketing_automation.email-studio', titleKey: 'marketing_automation.tours.emailStudio.title', href: '/backend/marketing/email-templates' },
    { id: 'marketing_automation.privacy-undo', titleKey: 'marketing_automation.tours.privacyUndo.title', href: '/backend/marketing/consents' },
];
export function GuidedToursCard() {
    const t = useT();
    const availability = useGuidedToursAvailability();
    const [completed, setCompleted] = React.useState(0);
    const [openMap, setOpenMap] = React.useState(false);
    React.useEffect(() => {
        if (availability !== 'available')
            return;
        void apiCall('/api/guided_tours/tours').then((result) => {
            const tours = result.result?.tours ?? [];
            setCompleted(tours.filter((tour) => tour.state?.status === 'completed').length);
        });
    }, [availability]);
    if (availability === 'unknown')
        return null;
    if (availability === 'unavailable') {
        return (_jsxs("div", { className: "mb-4 rounded-lg border border-border p-3", children: [_jsx("button", { type: "button", className: "text-sm font-medium", onClick: () => setOpenMap((value) => !value), children: t('marketing_automation.tours.quickMap', 'Quick module map') }), openMap ? (_jsxs("div", { className: "mt-2 flex flex-wrap gap-2 text-sm", children: [_jsx("a", { className: "underline", href: "/backend/marketing/channels", children: t('marketing_automation.tours.map.channels', 'Channels') }), _jsx("a", { className: "underline", href: "/backend/marketing/segments", children: t('marketing_automation.tours.map.segments', 'Segments') }), _jsx("a", { className: "underline", href: "/backend/marketing/campaigns", children: t('marketing_automation.tours.map.campaigns', 'Campaigns') }), _jsx("a", { className: "underline", href: "/backend/marketing/email-templates", children: t('marketing_automation.tours.map.studio', 'Email Studio') }), _jsx("a", { className: "underline", href: "/backend/marketing/privacy-compliance", children: t('marketing_automation.tours.map.privacy', 'Privacy') })] })) : null] }));
    }
    return (_jsxs("div", { className: "mb-4 rounded-lg border border-border p-4", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.tours.cardTitle', 'Interactive guides') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => openGuidedToursDialog(), children: t('marketing_automation.tours.openCatalog', 'Guides') })] }), _jsx(Progress, { value: (completed / 5) * 100 }), _jsx("p", { className: "mt-1 text-xs text-muted-foreground", children: t('marketing_automation.tours.progress', '{count} of 5 completed').replace('{count}', String(completed)) }), _jsx("div", { className: "mt-3 grid gap-2 md:grid-cols-2", children: TOURS.map((tour) => (_jsxs("div", { className: "flex items-center justify-between gap-2 rounded-md border border-border p-2", children: [_jsx("span", { className: "text-sm", children: t(tour.titleKey, tour.id) }), _jsxs("div", { className: "flex gap-1", children: [_jsx(Button, { type: "button", size: "sm", onClick: () => startGuidedTour(tour.id), children: t('marketing_automation.tours.start', 'Start') }), _jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => startGuidedTour(tour.id, true), children: t('marketing_automation.tours.restart', 'Restart') })] })] }, tour.id))) })] }));
}
