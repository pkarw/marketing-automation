'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useBrandKit } from "../../../../components/email/useBrandKit.js";
import { BrandKitLogo } from "../../../../components/BrandKitLogo.js";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
import { ApprovalStatusBar } from "../../../../components/ApprovalStatusBar.js";
import { useMarketingMutation } from "../../../../components/useMarketingMutation.js";
import { MediaPickerDialog } from "../../../../components/email/MediaPickerDialog.js";
import { TemplateVersionHistory } from "../../../../components/TemplateVersionHistory.js";
type Field = {
    key: string;
    type: string;
    required?: boolean;
    label?: string;
};
type FormRecord = {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    fields: Field[];
    consentText: string | null;
    doubleOptInEnabled: boolean;
    confirmationEmailSubject: string | null;
    confirmationEmailDocument: Record<string, unknown> | null;
    thankYouMessage: string | null;
    status: string;
};
const FIELD_KEYS = ['email', 'firstName', 'lastName', 'company', 'phone'] as const;
export default function FormStudioPage({ params }: {
    params: {
        id: string;
    };
}) {
    const t = useT();
    const kit = useBrandKit();
    const runMutation = useMarketingMutation('forms');
    const [form, setForm] = React.useState<FormRecord | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    const [publishOpen, setPublishOpen] = React.useState(false);
    const mode = typeof form?.confirmationEmailDocument?.mode === 'string' ? String(form.confirmationEmailDocument.mode) : 'hosted';
    const [picker, setPicker] = React.useState(false);
    const [heroUrl, setHeroUrl] = React.useState<string | null>(null);
    const load = React.useCallback(async () => {
        const result = await apiCall<FormRecord>(`/api/marketing_automation/forms/${params.id}`);
        if (result.ok && result.result)
            setForm(result.result);
        else
            setError(t('marketing_automation.forms.loadFailed', 'Could not load the form.'));
    }, [params.id, t]);
    React.useEffect(() => { void load(); }, [load]);
    const save = async (patch: Partial<FormRecord>) => {
        if (!form)
            return;
        const next = { ...form, ...patch };
        setForm(next);
        await runMutation(() => apiCallOrThrow(`/api/marketing_automation/forms/${params.id}`, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(patch),
        }));
    };
    const toggleField = (key: string, enabled: boolean) => {
        if (!form)
            return;
        const without = form.fields.filter((field) => field.key !== key);
        const fields = enabled ? [...without, { key, type: key === 'email' ? 'email' : 'text', required: key === 'email', label: key }] : without;
        void save({ fields });
    };
    if (!form)
        return <Page><PageBody>{error ? <Alert status="error"><AlertDescription>{error}</AlertDescription></Alert> : <Spinner />}</PageBody></Page>;
    const hosted = `/lp/${form.slug}`;
    const embed = `<form data-om-form="${form.slug}"></form>`;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={ACQUISITION_TABS}/>
        <ApprovalStatusBar resourceType="form" resourceId={params.id}/>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold">{form.title} · {form.status}</h1>
          <div className="flex gap-2">
            <TemplateVersionHistory templateId={params.id} kind="form"/>
            {form.status === 'published' ? (<Button variant="outline" onClick={() => { void runMutation(() => apiCallOrThrow(`/api/marketing_automation/forms/${params.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'unpublish' }) })).then(() => load()); }}>{t('marketing_automation.forms.unpublish', 'Unpublish')}</Button>) : (<Button onClick={() => { void runMutation(() => apiCallOrThrow(`/api/marketing_automation/forms/${params.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'publish' }) })).then(() => { setPublishOpen(true); void load(); }); }}>{t('marketing_automation.forms.publish', 'Publish')}</Button>)}
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <Label>{t('marketing_automation.forms.field.title', 'Title')}</Label>
              <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} onBlur={() => { void save({ title: form.title }); }}/>
            </div>
            <div>
              <Label>{t('marketing_automation.forms.field.slug', 'Slug')}</Label>
              <Input value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} onBlur={() => { void save({ slug: form.slug }); }}/>
            </div>
            <SegmentedControl value={mode} onValueChange={(next) => { void save({ confirmationEmailDocument: { ...(form.confirmationEmailDocument ?? {}), mode: next } }); }}>
              <SegmentedControlItem value="embed">{t('marketing_automation.forms.mode.embed', 'Inline embed')}</SegmentedControlItem>
              <SegmentedControlItem value="hosted">{t('marketing_automation.forms.mode.hosted', 'Hosted page')}</SegmentedControlItem>
              <SegmentedControlItem value="popup">{t('marketing_automation.forms.mode.popup', 'Popup / Slide-in')}</SegmentedControlItem>
            </SegmentedControl>
            {mode === 'hosted' ? (<div className="space-y-2">
                <Label>{t('marketing_automation.forms.seoTitle', 'SEO title')}</Label>
                <Input value={typeof form.confirmationEmailDocument?.seoTitle === 'string' ? form.confirmationEmailDocument.seoTitle : form.title} onBlur={(event) => { void save({ confirmationEmailDocument: { ...(form.confirmationEmailDocument ?? {}), seoTitle: event.target.value } }); }}/>
                <Label>{t('marketing_automation.forms.seoDescription', 'SEO description')}</Label>
                <Textarea value={typeof form.confirmationEmailDocument?.seoDescription === 'string' ? form.confirmationEmailDocument.seoDescription : ''} onBlur={(event) => { void save({ confirmationEmailDocument: { ...(form.confirmationEmailDocument ?? {}), seoDescription: event.target.value } }); }}/>
              </div>) : null}
            <div className="space-y-2">
              {FIELD_KEYS.map((key) => (<CheckboxField key={key} id={`field-${key}`} label={t(`marketing_automation.forms.field.${key}`, key)} checked={form.fields.some((field) => field.key === key)} onCheckedChange={(checked) => toggleField(key, checked === true)}/>))}
              <CheckboxField id="field-consent" label={t('marketing_automation.forms.field.consent', 'Required GDPR consent')} checked onCheckedChange={() => undefined}/>
            </div>
            <div>
              <Label>{t('marketing_automation.forms.consentText', 'Consent text')}</Label>
              <Textarea value={form.consentText ?? ''} onChange={(event) => setForm({ ...form, consentText: event.target.value })} onBlur={() => { void save({ consentText: form.consentText }); }}/>
            </div>
            <SwitchField label={t('marketing_automation.forms.doi', 'Require double opt-in')} checked={form.doubleOptInEnabled} onCheckedChange={(checked) => { void save({ doubleOptInEnabled: checked === true }); }}/>
            <div>
              <Label>{t('marketing_automation.forms.doiSubject', 'Confirmation email subject')}</Label>
              <Input value={form.confirmationEmailSubject ?? ''} onChange={(event) => setForm({ ...form, confirmationEmailSubject: event.target.value })} onBlur={() => { void save({ confirmationEmailSubject: form.confirmationEmailSubject }); }}/>
            </div>
            <div>
              <Label>{t('marketing_automation.forms.doiBody', 'Confirmation email')}</Label>
              <Textarea value={typeof form.confirmationEmailDocument?.html === 'string' ? form.confirmationEmailDocument.html : ''} onChange={(event) => setForm({ ...form, confirmationEmailDocument: { ...(form.confirmationEmailDocument ?? {}), html: event.target.value } })} onBlur={() => { void save({ confirmationEmailDocument: form.confirmationEmailDocument }); }}/>
            </div>
          </div>
          <div className="rounded-lg border p-6" style={{ background: kit.colors.background, color: kit.colors.text, fontFamily: kit.typography.bodyFont }}>
            <Button type="button" variant="outline" size="sm" className="mb-3" onClick={() => setPicker(true)}>{t('marketing_automation.mediaPicker.open', 'Choose from library')}</Button>
            <MediaPickerDialog open={picker} onOpenChange={setPicker} onPick={(item) => setHeroUrl(item.url)}/>
            {heroUrl ? <img src={heroUrl} alt="" className="mb-3 max-h-24 rounded-md"/> : null}
            <BrandKitLogo logoUrl={kit.logoUrl} logoAlt={kit.logoAlt} fallback={t('marketing_automation.forms.brandFallback', 'Brand')} className="mb-4 h-10"/>
            <h2 className="text-lg font-semibold">{form.title}</h2>
            {form.description ? <p className="mt-2 text-sm">{form.description}</p> : null}
            {form.fields.filter((field) => field.key !== 'consent').map((field) => (<Input key={field.key} className="mt-3" placeholder={field.label || field.key}/>))}
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" disabled/>
              {form.consentText || t('marketing_automation.forms.field.consent', 'Required GDPR consent')}
            </label>
            <Button className="mt-3" style={{ background: kit.colors.primary }}>{t('marketing_automation.forms.submit', 'Submit')}</Button>
          </div>
        </div>
        <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('marketing_automation.forms.published', 'Form published')}</DialogTitle>
            </DialogHeader>
            <p className="text-sm">{t('marketing_automation.forms.hostedLink', 'Hosted page')}: {hosted}</p>
            <Textarea readOnly value={embed}/>
            <Button type="button" onClick={() => { void navigator.clipboard.writeText(embed); }}>{t('marketing_automation.forms.copyEmbed', 'Copy embed code')}</Button>
          </DialogContent>
        </Dialog>
      </PageBody>
    </Page>);
}
