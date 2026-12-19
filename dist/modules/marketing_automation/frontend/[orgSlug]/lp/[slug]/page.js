'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { DEFAULT_BRAND_KIT } from "../../../../lib/email/schema.js";
import { BrandKitLogo } from "../../../../components/BrandKitLogo.js";
export default function LandingPage({ params }) {
    const t = useT();
    const [form, setForm] = React.useState(null);
    const [values, setValues] = React.useState({});
    const [consent, setConsent] = React.useState(false);
    const [website, setWebsite] = React.useState('');
    const [done, setDone] = React.useState(false);
    const [submitting, setSubmitting] = React.useState(false);
    const [error, setError] = React.useState(null);
    const kit = form?.brandKit ?? DEFAULT_BRAND_KIT;
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/public/forms/${params.slug}/submit?org=${encodeURIComponent(params.orgSlug)}`)
            .then((result) => {
            if (result.ok && result.result)
                setForm(result.result);
            else
                setError(t('marketing_automation.forms.loadFailed', 'Could not load the form.'));
        });
    }, [params.orgSlug, params.slug, t]);
    if (done) {
        return (_jsx("div", { className: "mx-auto max-w-md p-8", style: { background: kit.colors.background, color: kit.colors.text }, children: _jsx("p", { children: form?.doubleOptInEnabled
                    ? t('marketing_automation.forms.doiThanks', 'Check your inbox and confirm your subscription.')
                    : (form?.thankYouMessage || t('marketing_automation.forms.thanks', 'Thank you.')) }) }));
    }
    if (!form)
        return _jsx("p", { className: "p-8", children: error || t('marketing_automation.forms.loading', 'Loading the form…') });
    const fields = (form.fields ?? []).filter((field) => field.key !== 'consent');
    return (_jsxs("form", { className: "mx-auto max-w-md space-y-3 p-8", style: { background: kit.colors.background, color: kit.colors.text, fontFamily: kit.typography.bodyFont }, onSubmit: (event) => {
            event.preventDefault();
            if (submitting)
                return;
            setSubmitting(true);
            setError(null);
            void apiCall(`/api/marketing_automation/public/forms/${params.slug}/submit?org=${encodeURIComponent(params.orgSlug)}`, {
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
        }, children: [_jsx(BrandKitLogo, { logoUrl: kit.logoUrl, logoAlt: kit.logoAlt, fallback: t('marketing_automation.forms.brandFallback', 'Brand'), className: "h-10" }), _jsx("h1", { className: "text-xl font-semibold", children: form.title }), form.description ? _jsx("p", { children: form.description }) : null, fields.map((field) => (_jsx(Input, { type: field.key === 'email' ? 'email' : 'text', required: field.required !== false && field.key === 'email', value: values[field.key] ?? '', onChange: (event) => setValues({ ...values, [field.key]: event.target.value }), placeholder: field.label || field.key }, field.key))), _jsx("input", { className: "hidden", tabIndex: -1, autoComplete: "off", value: website, onChange: (event) => setWebsite(event.target.value), "aria-hidden": "true" }), _jsx(CheckboxField, { id: "gdpr-consent", label: form.consentText || t('marketing_automation.forms.field.consent', 'I agree to receive email.'), checked: consent, onCheckedChange: (checked) => setConsent(checked === true) }), error ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: error }) }) : null, _jsx(Button, { type: "submit", disabled: submitting, style: { background: kit.colors.primary }, children: t('marketing_automation.forms.submit', 'Submit') })] }));
}
