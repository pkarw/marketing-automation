'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
export default function LandingPage({ params }) {
    const t = useT();
    const [form, setForm] = React.useState(null);
    const [email, setEmail] = React.useState('');
    const [website, setWebsite] = React.useState('');
    const [done, setDone] = React.useState(false);
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/public/forms/${params.slug}/submit?org=${encodeURIComponent(params.orgSlug)}`)
            .then((result) => {
            if (result.ok && result.result)
                setForm(result.result);
        });
    }, [params.orgSlug, params.slug]);
    if (done)
        return _jsx("p", { className: "p-8", children: form?.thankYouMessage || t('marketing_automation.forms.thanks', 'Check your inbox to confirm.') });
    if (!form)
        return _jsx("p", { className: "p-8", children: t('marketing_automation.forms.loading', 'Loading the form…') });
    return (_jsxs("form", { className: "mx-auto max-w-md space-y-3 p-8", onSubmit: (event) => {
            event.preventDefault();
            void apiCall(`/api/marketing_automation/public/forms/${params.slug}/submit?org=${encodeURIComponent(params.orgSlug)}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ email, website }),
            }).then(() => setDone(true));
        }, children: [_jsx("h1", { className: "text-xl font-semibold", children: form.title }), form.description ? _jsx("p", { children: form.description }) : null, _jsx(Input, { type: "email", required: true, value: email, onChange: (event) => setEmail(event.target.value), placeholder: t('marketing_automation.forms.field.email', 'Email') }), _jsx("input", { className: "hidden", tabIndex: -1, autoComplete: "off", value: website, onChange: (event) => setWebsite(event.target.value), "aria-hidden": "true" }), form.consentText ? _jsx("p", { className: "text-sm text-muted-foreground", children: form.consentText }) : null, _jsx(Button, { type: "submit", children: t('marketing_automation.forms.submit', 'Submit') })] }));
}
