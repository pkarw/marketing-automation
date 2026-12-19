'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { DEFAULT_BRAND_KIT, type BrandKit } from "../../../../lib/email/schema.js";
import { BrandKitLogo } from "../../../../components/BrandKitLogo.js";
type Field = {
    key: string;
    type?: string;
    required?: boolean;
    label?: string;
};
type FormView = {
    title: string;
    description: string | null;
    consentText: string | null;
    thankYouMessage: string | null;
    doubleOptInEnabled: boolean;
    fields: Field[];
    brandKit: BrandKit | null;
};
export default function LandingPage({ params }: {
    params: {
        orgSlug: string;
        slug: string;
    };
}) {
    const t = useT();
    const [form, setForm] = React.useState<FormView | null>(null);
    const [values, setValues] = React.useState<Record<string, string>>({});
    const [consent, setConsent] = React.useState(false);
    const [website, setWebsite] = React.useState('');
    const [done, setDone] = React.useState(false);
    const [submitting, setSubmitting] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const kit = form?.brandKit ?? DEFAULT_BRAND_KIT;
    React.useEffect(() => {
        void apiCall<FormView>(`/api/marketing_automation/public/forms/${params.slug}/submit?org=${encodeURIComponent(params.orgSlug)}`)
            .then((result) => {
            if (result.ok && result.result)
                setForm(result.result);
            else
                setError(t('marketing_automation.forms.loadFailed', 'Could not load the form.'));
        });
    }, [params.orgSlug, params.slug, t]);
    if (done) {
        return (<div className="mx-auto max-w-md p-8" style={{ background: kit.colors.background, color: kit.colors.text }}>
        <p>{form?.doubleOptInEnabled
                ? t('marketing_automation.forms.doiThanks', 'Check your inbox and confirm your subscription.')
                : (form?.thankYouMessage || t('marketing_automation.forms.thanks', 'Thank you.'))}</p>
      </div>);
    }
    if (!form)
        return <p className="p-8">{error || t('marketing_automation.forms.loading', 'Loading the form…')}</p>;
    const fields = (form.fields ?? []).filter((field) => field.key !== 'consent');
    return (<form className="mx-auto max-w-md space-y-3 p-8" style={{ background: kit.colors.background, color: kit.colors.text, fontFamily: kit.typography.bodyFont }} onSubmit={(event) => {
            event.preventDefault();
            if (submitting)
                return;
            setSubmitting(true);
            setError(null);
            void apiCall<{
                ok?: boolean;
                error?: string;
            }>(`/api/marketing_automation/public/forms/${params.slug}/submit?org=${encodeURIComponent(params.orgSlug)}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    email: values.email,
                    firstName: values.firstName,
                    lastName: values.lastName,
                    company: values.company,
                    phone: values.phone,
                    consent,
                    website,
                }),
            }).then((result) => {
                if (!result.ok || result.result?.ok === false) {
                    setError(result.result?.error || t('marketing_automation.forms.submitFailed', 'The form could not be submitted.'));
                    return;
                }
                setDone(true);
            }).finally(() => {
                setSubmitting(false);
            });
        }}>
      <BrandKitLogo logoUrl={kit.logoUrl} logoAlt={kit.logoAlt} fallback={t('marketing_automation.forms.brandFallback', 'Brand')} className="h-10"/>
      <h1 className="text-xl font-semibold">{form.title}</h1>
      {form.description ? <p>{form.description}</p> : null}
      {fields.map((field) => (<Input key={field.key} type={field.key === 'email' ? 'email' : 'text'} required={field.required !== false && field.key === 'email'} value={values[field.key] ?? ''} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })} placeholder={field.label || field.key}/>))}
      <input className="hidden" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} aria-hidden="true"/>
      <CheckboxField id="gdpr-consent" label={form.consentText || t('marketing_automation.forms.field.consent', 'I agree to receive email.')} checked={consent} onCheckedChange={(checked) => setConsent(checked === true)}/>
      {error ? <Alert status="error"><AlertDescription>{error}</AlertDescription></Alert> : null}
      <Button type="submit" disabled={submitting} style={{ background: kit.colors.primary }}>{t('marketing_automation.forms.submit', 'Submit')}</Button>
    </form>);
}
