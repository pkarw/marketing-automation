'use client';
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
] as const;
export function GuidedToursCard() {
    const t = useT();
    const availability = useGuidedToursAvailability();
    const [completed, setCompleted] = React.useState(0);
    const [openMap, setOpenMap] = React.useState(false);
    React.useEffect(() => {
        if (availability !== 'available')
            return;
        void apiCall<{
            tours?: Array<{
                id: string;
                state?: {
                    status?: string;
                };
            }>;
        }>('/api/guided_tours/tours').then((result) => {
            const tours = result.result?.tours ?? [];
            setCompleted(tours.filter((tour) => tour.state?.status === 'completed').length);
        });
    }, [availability]);
    if (availability === 'unknown')
        return null;
    if (availability === 'unavailable') {
        return (<div className="mb-4 rounded-lg border border-border p-3">
        <button type="button" className="text-sm font-medium" onClick={() => setOpenMap((value) => !value)}>
          {t('marketing_automation.tours.quickMap', 'Quick module map')}
        </button>
        {openMap ? (<div className="mt-2 flex flex-wrap gap-2 text-sm">
            <a className="underline" href="/backend/marketing/channels">{t('marketing_automation.tours.map.channels', 'Channels')}</a>
            <a className="underline" href="/backend/marketing/segments">{t('marketing_automation.tours.map.segments', 'Segments')}</a>
            <a className="underline" href="/backend/marketing/campaigns">{t('marketing_automation.tours.map.campaigns', 'Campaigns')}</a>
            <a className="underline" href="/backend/marketing/email-templates">{t('marketing_automation.tours.map.studio', 'Email Studio')}</a>
            <a className="underline" href="/backend/marketing/privacy-compliance">{t('marketing_automation.tours.map.privacy', 'Privacy')}</a>
          </div>) : null}
      </div>);
    }
    return (<div className="mb-4 rounded-lg border border-border p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-medium">{t('marketing_automation.tours.cardTitle', 'Interactive guides')}</div>
        <Button type="button" variant="outline" size="sm" onClick={() => openGuidedToursDialog()}>
          {t('marketing_automation.tours.openCatalog', 'Guides')}
        </Button>
      </div>
      <Progress value={(completed / 5) * 100}/>
      <p className="mt-1 text-xs text-muted-foreground">{t('marketing_automation.tours.progress', '{count} of 5 completed').replace('{count}', String(completed))}</p>
      <div className="mt-3 grid gap-2 md:grid-cols-2">
        {TOURS.map((tour) => (<div key={tour.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2">
            <span className="text-sm">{t(tour.titleKey, tour.id)}</span>
            <div className="flex gap-1">
              <Button type="button" size="sm" onClick={() => startGuidedTour(tour.id)}>{t('marketing_automation.tours.start', 'Start')}</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => startGuidedTour(tour.id, true)}>{t('marketing_automation.tours.restart', 'Restart')}</Button>
            </div>
          </div>))}
      </div>
    </div>);
}
