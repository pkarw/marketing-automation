'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
export default function DeliverabilityPage() {
    const t = useT();
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx("h1", { className: "mb-3 text-lg font-semibold", children: t('marketing_automation.deliverability.title', 'Deliverability') }), _jsx(Alert, { status: "information", children: _jsx(AlertDescription, { children: t('marketing_automation.deliverability.webhookHelp', 'Point Resend, Postmark or SES at /api/marketing_automation/webhooks/esp/{provider} and set OM_MARKETING_ESP_RESEND_SECRET, OM_MARKETING_ESP_POSTMARK_SECRET or OM_MARKETING_ESP_SES_SECRET.') }) })] }) }));
}
