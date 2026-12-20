'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { CONTENT_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { TourTriggerButton } from "../../../components/TourTriggerButton.js";
import { tourAnchorProps } from "@open-mercato/shared/lib/guided-tours/anchor";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { AiDraftBadge } from "../../../components/ai/AiDraftBadge.js";
import { emptyBlocksDocument } from "../../../lib/email/document-edit.js";
import { STARTER_TEMPLATE_KEYS, starterTemplate } from "../../../lib/email/starter-templates.js";
export default function EmailTemplatesPage() {
    const t = useT();
    const router = useRouter();
    const [items, setItems] = React.useState([]);
    const runMutation = useMarketingMutation('email-templates');
    const load = React.useCallback(() => {
        void apiCall('/api/marketing_automation/email-templates').then((result) => {
            if (result.ok)
                setItems(result.result?.items ?? []);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const createFrom = async (name, key, document) => {
        try {
            const created = await runMutation(() => apiCallOrThrow('/api/marketing_automation/email-templates', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ name, key, document }),
            }));
            if (created.result?.id)
                router.push(`/backend/marketing/email-templates/${created.result.id}`);
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: CONTENT_TABS }), _jsxs("div", { className: "mb-3 flex justify-end gap-2", children: [_jsx(TourTriggerButton, { tourId: "marketing_automation.email-studio" }), _jsx(Button, { type: "button", onClick: () => void createFrom(t('marketing_automation.studio.template.newName', 'New template'), null, emptyBlocksDocument()), ...tourAnchorProps('marketing_automation.templates.list-or-create'), children: t('marketing_automation.studio.template.new', '+ New template') })] }), _jsxs("div", { className: "grid gap-3 md:grid-cols-3", children: [STARTER_TEMPLATE_KEYS.map((key) => (_jsxs("article", { className: "rounded-md border border-border p-3", children: [_jsxs("div", { className: "mb-2 flex items-center gap-2", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t(`marketing_automation.studio.starter.${key}`, key) }), _jsx(StatusBadge, { variant: "neutral", children: t('marketing_automation.studio.badge.builtin', 'Built-in') })] }), _jsx(Button, { type: "button", size: "sm", onClick: () => void createFrom(t(`marketing_automation.studio.starter.${key}`, key), key, starterTemplate(key)), children: t('marketing_automation.studio.template.use', 'Use') })] }, key))), items.length === 0 ? (_jsx("p", { className: "text-sm text-muted-foreground md:col-span-3", children: t('marketing_automation.studio.template.empty', 'No custom templates yet. Use a starter, or create a blank one.') })) : null, items.map((item) => (_jsxs("article", { className: "rounded-md border border-border p-3", children: [_jsxs("div", { className: "mb-2 flex flex-wrap items-center gap-2", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: item.name }), _jsx(StatusBadge, { variant: "info", children: t('marketing_automation.studio.badge.custom', 'Custom') }), _jsx(AiDraftBadge, { origin: item.origin, reviewedAt: item.reviewedAt })] }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => router.push(`/backend/marketing/email-templates/${item.id}`), children: t('marketing_automation.action.edit', 'Edit') }), _jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => void createFrom(`${item.name} copy`, item.key, item.document), children: t('marketing_automation.studio.template.duplicate', 'Duplicate') })] })] }, item.id)))] })] }) }));
}
