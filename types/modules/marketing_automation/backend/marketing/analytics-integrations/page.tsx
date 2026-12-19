'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher, brandApiSuffix, readBrandContext } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { previewTaggedUrl, DEFAULT_UTM_TEMPLATE, type UtmTemplate } from "../../../lib/integrations/utm.js";
type Config = {
    inherited: boolean;
    utmEnabled: boolean;
    preserveManualUtm: boolean;
    channels: Record<string, boolean>;
    template: UtmTemplate;
    previewUrl: string;
    ga4: {
        enabled: boolean;
        measurementId: string | null;
        secretMask: string | null;
        sent24h: number;
        errors24h: number;
    };
    posthog: {
        enabled: boolean;
        region: string;
        host: string | null;
        keyMask: string | null;
        sent24h: number;
        errors24h: number;
    };
    events: Record<string, boolean>;
};
export default function AnalyticsIntegrationsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('analytics-utm');
    const [config, setConfig] = React.useState<Config | null>(null);
    const [sampleUrl, setSampleUrl] = React.useState(() => t('marketing_automation.v10.utm.sampleUrl', 'https://store.example.com/collection'));
    const [ga4Secret, setGa4Secret] = React.useState('');
    const [posthogKey, setPosthogKey] = React.useState('');
    const [rotateGa4, setRotateGa4] = React.useState(false);
    const [rotatePosthog, setRotatePosthog] = React.useState(false);
    const [testResult, setTestResult] = React.useState<string | null>(null);
    const load = React.useCallback(() => {
        void apiCall<Config>(`/api/marketing_automation/analytics-utm${brandApiSuffix()}`).then((result) => {
            if (result.ok && result.result)
                setConfig(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    if (!config)
        return <Page><PageBody><MarketingSubNav items={SETTINGS_TABS}/><Skeleton className="h-40 w-full"/></PageBody></Page>;
    const preview = previewTaggedUrl(sampleUrl, config.template ?? DEFAULT_UTM_TEMPLATE, {
        channel: 'email',
        campaignName: t('marketing_automation.v10.utm.sampleCampaign', 'spring 2026'),
        variant: t('marketing_automation.v10.utm.sampleVariant', 'variant_b'),
    }, config.preserveManualUtm);
    const [base, query] = preview.split('?');
    const save = (patch: Partial<Config> & Record<string, unknown>) => {
        void runMutation(() => apiCallOrThrow(`/api/marketing_automation/analytics-utm${brandApiSuffix()}`, {
            method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch),
        })).then(load);
    };
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">{t('marketing_automation.v10.analytics.title', 'Analytics and UTM')}</h1>
          <BrandSwitcher onChange={() => load()}/>
        </div>
        {!readBrandContext()
            ? <Badge className="mb-3">{t('marketing_automation.v10.defaultAllBrands', 'Default for all brands')}</Badge>
            : config.inherited
                ? <Badge className="mb-3">{t('marketing_automation.v10.inherited', 'Inherited from default brand settings')}</Badge>
                : <Badge className="mb-3">{t('marketing_automation.v10.overridden', 'Overridden for this brand')}</Badge>}

        <section className="mb-6 rounded-lg border border-border p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-medium">{t('marketing_automation.v10.utm.title', 'Global UTM auto-tagging')}</h2>
            <StatusBadge variant={config.utmEnabled ? 'success' : 'warning'}>{config.utmEnabled ? t('marketing_automation.v10.status.active', 'Active') : t('marketing_automation.v10.status.off', 'Off')}</StatusBadge>
          </div>
          <SwitchField label={t('marketing_automation.v10.utm.enable', 'Automatically add UTM parameters to campaign links')} checked={config.utmEnabled} onCheckedChange={(checked) => save({ utmEnabled: checked === true })}/>
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            <CheckboxField label={t('marketing_automation.v10.utm.email', 'Email')} checked={config.channels.email !== false} onCheckedChange={(checked) => save({ channels: { ...config.channels, email: checked === true } })}/>
            <CheckboxField label={t('marketing_automation.v10.utm.sms', 'SMS')} checked={config.channels.sms !== false} onCheckedChange={(checked) => save({ channels: { ...config.channels, sms: checked === true } })}/>
            <CheckboxField label={t('marketing_automation.v10.utm.portal', 'Customer portal')} checked={config.channels.portal !== false} onCheckedChange={(checked) => save({ channels: { ...config.channels, portal: checked === true } })}/>
          </div>
          <SwitchField className="mt-3" label={t('marketing_automation.v10.utm.preserve', 'Do not overwrite manual UTM parameters')} checked={config.preserveManualUtm} onCheckedChange={(checked) => save({ preserveManualUtm: checked === true })}/>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {(['source', 'medium', 'campaign', 'content', 'term'] as const).map((field) => (<div key={field} className="space-y-1">
                <Label>{t(`marketing_automation.v10.utm.${field}`, field)}</Label>
                <div className="flex gap-2">
                  <Input value={config.template[field] ?? ''} onChange={(event) => setConfig({ ...config, template: { ...config.template, [field]: event.target.value } })}/>
                  <Button type="button" variant="outline" size="sm" onClick={() => setConfig({ ...config, template: { ...config.template, [field]: field === 'medium' ? '[channel]' : field === 'campaign' ? '[campaign]' : field === 'content' ? '[variant]' : '[segment]' } })}>
                    {t('marketing_automation.v10.utm.addVar', 'Variable')}
                  </Button>
                </div>
              </div>))}
          </div>
          <Button className="mt-3" onClick={() => save({ template: config.template })}>{t('marketing_automation.v10.save', 'Save')}</Button>
          <div className="mt-4">
            <Label>{t('marketing_automation.v10.utm.sample', 'Sample URL')}</Label>
            <Input value={sampleUrl} onChange={(event) => setSampleUrl(event.target.value)}/>
            <p className="mt-2 break-all text-sm">{base}{query ? '?' : ''}<span className="font-medium text-primary">{query}</span></p>
          </div>
          <Alert className="mt-3" status="information">
            <AlertDescription>{t('marketing_automation.v10.utm.exceptions', 'mailto:, tel:, hash links and signed unsubscribe or double opt-in links never receive UTM parameters.')}</AlertDescription>
          </Alert>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="min-w-0 rounded-lg border border-border p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-medium">{t('marketing_automation.v10.ga4.title', 'Google Analytics 4')}</h2>
              <StatusBadge variant={config.ga4.enabled ? 'success' : 'warning'}>{config.ga4.enabled ? t('marketing_automation.v10.status.connected', 'Active') : t('marketing_automation.v10.status.disconnected', 'Not configured')}</StatusBadge>
            </div>
            <Label>{t('marketing_automation.v10.ga4.measurementId', 'Measurement ID')}</Label>
            <Input value={config.ga4.measurementId ?? ''} onChange={(event) => setConfig({ ...config, ga4: { ...config.ga4, measurementId: event.target.value } })}/>
            {config.ga4.secretMask && !rotateGa4 ? (<div className="mt-2 flex items-center justify-between gap-2">
                <span>{config.ga4.secretMask}</span>
                <Button variant="outline" size="sm" onClick={() => setRotateGa4(true)}>{t('marketing_automation.v10.credentials.rotate', 'Rotate / change key')}</Button>
              </div>) : (<>
                <Label className="mt-2">{t('marketing_automation.v10.ga4.secret', 'API secret')}</Label>
                <Input type="password" value={ga4Secret} onChange={(event) => setGa4Secret(event.target.value)}/>
              </>)}
            <div className="mt-3 space-y-2">
              {['email_sent', 'email_clicked', 'form_submitted', 'journey_converted'].map((eventKey) => (<CheckboxField key={eventKey} label={t(`marketing_automation.v10.analyticsEvent.${eventKey}`, eventKey)} checked={config.events[eventKey] !== false} onCheckedChange={(checked) => save({ events: { ...config.events, [eventKey]: checked === true } })}/>))}
            </div>
            <SwitchField className="mt-3" label={t('marketing_automation.v10.consentLock', 'Send events only for contacts with analytics consent')} checked disabled/>
            <p className="mt-2 text-sm">{t('marketing_automation.v10.sent24h', 'Sent in 24 hours')}: {config.ga4.sent24h} · {t('marketing_automation.v10.errors', 'Errors')}: {config.ga4.errors24h}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {config.ga4.enabled ? (<Button variant="outline" onClick={() => save({ disconnect: 'ga4' })}>{t('marketing_automation.v10.disconnect', 'Disconnect')}</Button>) : (<Button onClick={() => save({ ga4Enabled: true, ga4MeasurementId: config.ga4.measurementId ?? undefined, ga4ApiSecret: ga4Secret || undefined })}>{t('marketing_automation.v10.connect', 'Connect')}</Button>)}
              <Button variant="outline" onClick={() => {
            void runMutation(() => apiCall<{
                httpStatus?: number;
                durationMs?: number;
            }>(`/api/marketing_automation/analytics-utm/test${brandApiSuffix()}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bridge: 'ga4' }) })).then((result) => {
                setTestResult(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`);
            });
        }}>{t('marketing_automation.v10.sendTestEvent', 'Send test event')}</Button>
            </div>
          </section>

          <section className="min-w-0 rounded-lg border border-border p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-medium">{t('marketing_automation.v10.posthog.title', 'PostHog')}</h2>
              <StatusBadge variant={config.posthog.enabled ? 'success' : 'warning'}>{config.posthog.enabled ? t('marketing_automation.v10.status.connected', 'Active') : t('marketing_automation.v10.status.disconnected', 'Not configured')}</StatusBadge>
            </div>
            <SegmentedControl value={config.posthog.region} onValueChange={(region) => setConfig({ ...config, posthog: { ...config.posthog, region } })}>
              <SegmentedControlItem value="eu">{t('marketing_automation.v10.posthog.eu', 'EU Cloud')}</SegmentedControlItem>
              <SegmentedControlItem value="us">{t('marketing_automation.v10.posthog.us', 'US Cloud')}</SegmentedControlItem>
              <SegmentedControlItem value="self">{t('marketing_automation.v10.posthog.self', 'Self-hosted')}</SegmentedControlItem>
            </SegmentedControl>
            {config.posthog.region === 'self' ? <Input className="mt-2" value={config.posthog.host ?? ''} onChange={(event) => setConfig({ ...config, posthog: { ...config.posthog, host: event.target.value } })}/> : null}
            {config.posthog.keyMask && !rotatePosthog ? (<div className="mt-2 flex items-center justify-between gap-2">
                <span>{config.posthog.keyMask}</span>
                <Button variant="outline" size="sm" onClick={() => setRotatePosthog(true)}>{t('marketing_automation.v10.credentials.rotate', 'Rotate / change key')}</Button>
              </div>) : (<>
                <Label className="mt-2">{t('marketing_automation.v10.posthog.key', 'Project API key')}</Label>
                <Input type="password" value={posthogKey} onChange={(event) => setPosthogKey(event.target.value)}/>
              </>)}
            <SwitchField className="mt-3" label={t('marketing_automation.v10.consentLock', 'Send events only for contacts with analytics consent')} checked disabled/>
            <p className="mt-2 text-sm">{t('marketing_automation.v10.sent24h', 'Sent in 24 hours')}: {config.posthog.sent24h}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {config.posthog.enabled ? (<Button variant="outline" onClick={() => save({ disconnect: 'posthog' })}>{t('marketing_automation.v10.disconnect', 'Disconnect')}</Button>) : (<Button onClick={() => save({ posthogEnabled: true, posthogApiKey: posthogKey || undefined, posthogRegion: config.posthog.region as 'eu' | 'us' | 'self', posthogHost: config.posthog.host ?? undefined })}>{t('marketing_automation.v10.connect', 'Connect')}</Button>)}
              <Button variant="outline" onClick={() => {
            void runMutation(() => apiCall<{
                httpStatus?: number;
                durationMs?: number;
            }>(`/api/marketing_automation/analytics-utm/test${brandApiSuffix()}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bridge: 'posthog' }) })).then((result) => {
                setTestResult(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`);
            });
        }}>{t('marketing_automation.v10.sendTestEvent', 'Send test event')}</Button>
            </div>
          </section>
        </div>
        {testResult ? <p className="mt-3 text-sm">{testResult}</p> : null}
      </PageBody>
    </Page>);
}
