'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
const FIELD_KEYS = ['email', 'firstName', 'lastName', 'company', 'phone'];
export default function FormStudioPage({ params }) {
    const t = useT();
    const kit = useBrandKit();
    const runMutation = useMarketingMutation('forms');
    const [form, setForm] = React.useState(null);
    const [error, setError] = React.useState(null);
    const [publishOpen, setPublishOpen] = React.useState(false);
    const mode = typeof form?.confirmationEmailDocument?.mode === 'string' ? String(form.confirmationEmailDocument.mode) : 'hosted';
    const [picker, setPicker] = React.useState(false);
    const [heroUrl, setHeroUrl] = React.useState(null);
    const load = React.useCallback(async () => {
        const result = await apiCall(`/api/marketing_automation/forms/${params.id}`);
        if (result.ok && result.result)
            setForm(result.result);
        else
            setError(t('marketing_automation.forms.loadFailed', 'Could not load the form.'));
    }, [params.id, t]);
    React.useEffect(() => { void load(); }, [load]);
    const save = async (patch) => {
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
    const toggleField = (key, enabled) => {
        if (!form)
            return;
        const without = form.fields.filter((field) => field.key !== key);
        const fields = enabled ? [...without, { key, type: key === 'email' ? 'email' : 'text', required: key === 'email', label: key }] : without;
        void save({ fields });
    };
    if (!form)
        return _jsx(Page, { children: _jsx(PageBody, { children: error ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: error }) }) : _jsx(Spinner, {}) }) });
    const hosted = `/lp/${form.slug}`;
    const embed = `<form data-om-form="${form.slug}"></form>`;
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: ACQUISITION_TABS }), _jsx(ApprovalStatusBar, { resourceType: "form", resourceId: params.id }), _jsxs("div", { className: "mb-4 flex items-center justify-between", children: [_jsxs("h1", { className: "text-lg font-semibold", children: [form.title, " \u00B7 ", form.status] }), _jsxs("div", { className: "flex gap-2", children: [_jsx(TemplateVersionHistory, { templateId: params.id, kind: "form" }), form.status === 'published' ? (_jsx(Button, { variant: "outline", onClick: () => { void runMutation(() => apiCallOrThrow(`/api/marketing_automation/forms/${params.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'unpublish' }) })).then(() => load()); }, children: t('marketing_automation.forms.unpublish', 'Unpublish') })) : (_jsx(Button, { onClick: () => { void runMutation(() => apiCallOrThrow(`/api/marketing_automation/forms/${params.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'publish' }) })).then(() => { setPublishOpen(true); void load(); }); }, children: t('marketing_automation.forms.publish', 'Publish') }))] })] }), _jsxs("div", { className: "grid gap-6 lg:grid-cols-2", children: [_jsxs("div", { className: "space-y-4", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.forms.field.title', 'Title') }), _jsx(Input, { value: form.title, onChange: (event) => setForm({ ...form, title: event.target.value }), onBlur: () => { void save({ title: form.title }); } })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.forms.field.slug', 'Slug') }), _jsx(Input, { value: form.slug, onChange: (event) => setForm({ ...form, slug: event.target.value }), onBlur: () => { void save({ slug: form.slug }); } })] }), _jsxs(SegmentedControl, { value: mode, onValueChange: (next) => { void save({ confirmationEmailDocument: { ...(form.confirmationEmailDocument ?? {}), mode: next } }); }, children: [_jsx(SegmentedControlItem, { value: "embed", children: t('marketing_automation.forms.mode.embed', 'Inline embed') }), _jsx(SegmentedControlItem, { value: "hosted", children: t('marketing_automation.forms.mode.hosted', 'Hosted page') }), _jsx(SegmentedControlItem, { value: "popup", children: t('marketing_automation.forms.mode.popup', 'Popup / Slide-in') })] }), mode === 'hosted' ? (_jsxs("div", { className: "space-y-2", children: [_jsx(Label, { children: t('marketing_automation.forms.seoTitle', 'SEO title') }), _jsx(Input, { value: typeof form.confirmationEmailDocument?.seoTitle === 'string' ? form.confirmationEmailDocument.seoTitle : form.title, onBlur: (event) => { void save({ confirmationEmailDocument: { ...(form.confirmationEmailDocument ?? {}), seoTitle: event.target.value } }); } }), _jsx(Label, { children: t('marketing_automation.forms.seoDescription', 'SEO description') }), _jsx(Textarea, { value: typeof form.confirmationEmailDocument?.seoDescription === 'string' ? form.confirmationEmailDocument.seoDescription : '', onBlur: (event) => { void save({ confirmationEmailDocument: { ...(form.confirmationEmailDocument ?? {}), seoDescription: event.target.value } }); } })] })) : null, _jsxs("div", { className: "space-y-2", children: [FIELD_KEYS.map((key) => (_jsx(CheckboxField, { id: `field-${key}`, label: t(`marketing_automation.forms.field.${key}`, key), checked: form.fields.some((field) => field.key === key), onCheckedChange: (checked) => toggleField(key, checked === true) }, key))), _jsx(CheckboxField, { id: "field-consent", label: t('marketing_automation.forms.field.consent', 'Required GDPR consent'), checked: true, onCheckedChange: () => undefined })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.forms.consentText', 'Consent text') }), _jsx(Textarea, { value: form.consentText ?? '', onChange: (event) => setForm({ ...form, consentText: event.target.value }), onBlur: () => { void save({ consentText: form.consentText }); } })] }), _jsx(SwitchField, { label: t('marketing_automation.forms.doi', 'Require double opt-in'), checked: form.doubleOptInEnabled, onCheckedChange: (checked) => { void save({ doubleOptInEnabled: checked === true }); } }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.forms.doiSubject', 'Confirmation email subject') }), _jsx(Input, { value: form.confirmationEmailSubject ?? '', onChange: (event) => setForm({ ...form, confirmationEmailSubject: event.target.value }), onBlur: () => { void save({ confirmationEmailSubject: form.confirmationEmailSubject }); } })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.forms.doiBody', 'Confirmation email') }), _jsx(Textarea, { value: typeof form.confirmationEmailDocument?.html === 'string' ? form.confirmationEmailDocument.html : '', onChange: (event) => setForm({ ...form, confirmationEmailDocument: { ...(form.confirmationEmailDocument ?? {}), html: event.target.value } }), onBlur: () => { void save({ confirmationEmailDocument: form.confirmationEmailDocument }); } })] })] }), _jsxs("div", { className: "rounded-lg border p-6", style: { background: kit.colors.background, color: kit.colors.text, fontFamily: kit.typography.bodyFont }, children: [_jsx(Button, { type: "button", variant: "outline", size: "sm", className: "mb-3", onClick: () => setPicker(true), children: t('marketing_automation.mediaPicker.open', 'Choose from library') }), _jsx(MediaPickerDialog, { open: picker, onOpenChange: setPicker, onPick: (item) => setHeroUrl(item.url) }), heroUrl ? _jsx("img", { src: heroUrl, alt: "", className: "mb-3 max-h-24 rounded-md" }) : null, _jsx(BrandKitLogo, { logoUrl: kit.logoUrl, logoAlt: kit.logoAlt, fallback: t('marketing_automation.forms.brandFallback', 'Brand'), className: "mb-4 h-10" }), _jsx("h2", { className: "text-lg font-semibold", children: form.title }), form.description ? _jsx("p", { className: "mt-2 text-sm", children: form.description }) : null, form.fields.filter((field) => field.key !== 'consent').map((field) => (_jsx(Input, { className: "mt-3", placeholder: field.label || field.key }, field.key))), _jsxs("label", { className: "mt-3 flex items-center gap-2 text-sm", children: [_jsx("input", { type: "checkbox", disabled: true }), form.consentText || t('marketing_automation.forms.field.consent', 'Required GDPR consent')] }), _jsx(Button, { className: "mt-3", style: { background: kit.colors.primary }, children: t('marketing_automation.forms.submit', 'Submit') })] })] }), _jsx(Dialog, { open: publishOpen, onOpenChange: setPublishOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.forms.published', 'Form published') }) }), _jsxs("p", { className: "text-sm", children: [t('marketing_automation.forms.hostedLink', 'Hosted page'), ": ", hosted] }), _jsx(Textarea, { readOnly: true, value: embed }), _jsx(Button, { type: "button", onClick: () => { void navigator.clipboard.writeText(embed); }, children: t('marketing_automation.forms.copyEmbed', 'Copy embed code') })] }) })] }) }));
}
