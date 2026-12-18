'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useBrandKit } from "../../../../components/email/useBrandKit.js";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
export default function FormStudioPage({ params }) {
    const t = useT();
    const kit = useBrandKit();
    const [title, setTitle] = React.useState('');
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: ACQUISITION_TABS }), _jsxs("div", { className: "grid gap-6 md:grid-cols-2", children: [_jsxs("div", { className: "space-y-2", children: [_jsx(Input, { value: title, onChange: (event) => setTitle(event.target.value), placeholder: t('marketing_automation.forms.field.title', 'Title') }), _jsx("p", { className: "text-xs text-muted-foreground", children: params.id }), _jsx(Button, { children: t('marketing_automation.forms.publish', 'Publish') })] }), _jsxs("div", { className: "rounded-lg border p-6", style: { background: kit.colors?.background ?? '#fff', color: kit.colors?.text ?? '#111' }, children: [_jsx("h2", { className: "text-lg font-semibold", children: title || t('marketing_automation.forms.preview', 'Preview') }), _jsx(Input, { className: "mt-3", placeholder: t('marketing_automation.forms.field.email', 'Email') }), _jsx(Button, { className: "mt-3", style: { background: kit.colors?.primary }, children: t('marketing_automation.forms.submit', 'Submit') })] })] })] }) }));
}
