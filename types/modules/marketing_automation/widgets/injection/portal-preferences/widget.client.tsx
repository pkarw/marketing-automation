'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { PortalCard } from "@open-mercato/ui/portal/components/PortalCard";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export default function PortalPreferencesWidget() {
    const t = useT();
    const [email, setEmail] = React.useState(true);
    const [sms, setSms] = React.useState(false);
    const [portal, setPortal] = React.useState(true);
    const [locale, setLocale] = React.useState('pl');
    const [snoozedUntil, setSnoozedUntil] = React.useState<string | null>(null);
    const [brands, setBrands] = React.useState<Array<{
        salesChannelId: string;
        name: string;
    }>>([]);
    const [saving, setSaving] = React.useState(false);
    React.useEffect(() => {
        void apiCall<{
            consent?: string | null;
            portal?: {
                consentPortal?: string | null;
                snoozedUntil?: string | null;
                preferredLocale?: string | null;
            };
            brands?: Array<{
                salesChannelId: string;
                name: string;
            }>;
        }>('/api/marketing_automation/portal/preferences').then((result) => {
            if (!result.ok || !result.result)
                return;
            setEmail(result.result.consent !== 'unsubscribed');
            setPortal(result.result.portal?.consentPortal !== 'unsubscribed');
            setSnoozedUntil(result.result.portal?.snoozedUntil ?? null);
            if (result.result.portal?.preferredLocale)
                setLocale(result.result.portal.preferredLocale);
            setBrands(result.result.brands ?? []);
        });
    }, []);
    const save = (patch: Record<string, unknown>) => {
        if (saving)
            return;
        setSaving(true);
        void apiCall('/api/marketing_automation/portal/preferences', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(patch),
        }).then((result) => {
            if (result.ok)
                flash(t('marketing_automation.portal.preferences.saved', 'Your communication preferences were saved'), 'success');
            else if (result.status === 409)
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
        }).finally(() => {
            setSaving(false);
        });
    };
    return (<div className="mt-6 w-full">
      <PortalCard>
        <h2 className="text-lg font-semibold">{t('marketing_automation.portal.preferences.title', 'Communication preferences and consent')}</h2>
        <div className="mt-3 space-y-3">
          <SwitchField checked={email} onCheckedChange={(checked) => setEmail(checked === true)} label={t('marketing_automation.portal.preferences.email', 'Marketing email')}/>
          <SwitchField checked={sms} onCheckedChange={(checked) => setSms(checked === true)} label={t('marketing_automation.portal.preferences.sms', 'SMS')}/>
          <SwitchField checked={portal} onCheckedChange={(checked) => setPortal(checked === true)} label={t('marketing_automation.portal.preferences.portal', 'Customer portal notifications')}/>
          <Select value={locale} onValueChange={setLocale}>
            <SelectTrigger aria-label={t('marketing_automation.portal.preferences.locale', 'Preferred language')}><SelectValue /></SelectTrigger>
            <SelectContent>
              {['en', 'pl', 'de', 'es', 'ko'].map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
            </SelectContent>
          </Select>
          {snoozedUntil ? (<div className="rounded-md border border-border p-3 text-sm">
              {t('marketing_automation.portal.preferences.snoozedUntil', 'Marketing is paused until')} {snoozedUntil.slice(0, 10)}
              <Button type="button" variant="outline" size="sm" className="ml-2" onClick={() => { setSnoozedUntil(null); save({ snoozeDays: 0 }); }}>
                {t('marketing_automation.portal.preferences.resume', 'Resume earlier')}
              </Button>
            </div>) : (<Button type="button" variant="outline" onClick={() => { save({ snoozeDays: 30 }); setSnoozedUntil(new Date(Date.now() + 30 * 86400000).toISOString()); }}>
              {t('marketing_automation.portal.preferences.snooze30d', 'Snooze for 30 days')}
            </Button>)}
          {brands.length > 1 ? (<div className="space-y-2 rounded-md border border-border p-3">
              <p className="text-sm font-medium">{t('marketing_automation.brands.consents.title', 'Brand consents')}</p>
              {brands.map((brand) => (<SwitchField key={brand.salesChannelId} checked={email} onCheckedChange={(checked) => save({ salesChannelId: brand.salesChannelId, consentEmail: checked === true })} label={brand.name}/>))}
              <Button type="button" variant="outline" onClick={() => save({ unsubscribeAllBrands: true, consentEmail: false })}>
                {t('marketing_automation.brands.consents.unsubscribe_all', 'Unsubscribe from all brands')}
              </Button>
            </div>) : null}
          <p className="text-xs text-muted-foreground">{t('marketing_automation.portal.preferences.transactional', 'Order confirmations, invoices and returns are always sent.')}</p>
          <Button type="button" disabled={saving} onClick={() => save({ consentEmail: email, consentSms: sms, consentPortal: portal, preferredLocale: locale })}>
            {t('marketing_automation.portal.preferences.save', 'Save preferences')}
          </Button>
        </div>
      </PortalCard>
    </div>);
}
