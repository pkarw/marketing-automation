'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { CONTENT_TABS, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../../components/useMarketingMutation.js";
import { EmailStudio } from "../../../../components/email/EmailStudio.js";
import { useMarketingCapabilities } from "../../../../components/email/useMarketingCapabilities.js";
import { AiReviewBanner } from "../../../../components/ai/AiReviewBanner.js";
import { emailDocumentSchema } from "../../../../lib/email/schema.js";
import { emptyBlocksDocument } from "../../../../lib/email/document-edit.js";
import { TemplateVersionHistory } from "../../../../components/TemplateVersionHistory.js";
import { tourAnchorProps } from "@open-mercato/shared/lib/guided-tours/anchor";
export default function EmailTemplateEditorPage({ params }) {
    const t = useT();
    const id = typeof params?.id === 'string' ? params.id : '';
    const [name, setName] = React.useState('');
    const [document, setDocument] = React.useState(emptyBlocksDocument());
    const [origin, setOrigin] = React.useState(null);
    const [reviewedAt, setReviewedAt] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const runMutation = useMarketingMutation('email-templates', id);
    const capabilities = useMarketingCapabilities();
    React.useEffect(() => {
        if (!id)
            return;
        void apiCall(`/api/marketing_automation/email-templates/${id}`).then((result) => {
            if (result.ok && result.result) {
                setName(result.result.name ?? '');
                const parsed = emailDocumentSchema.safeParse(result.result.document);
                if (parsed.success)
                    setDocument(parsed.data);
                setOrigin(result.result.origin ?? null);
                setReviewedAt(result.result.reviewedAt ?? null);
            }
            setLoading(false);
        });
    }, [id]);
    const save = async () => {
        try {
            await runMutation(() => apiCallOrThrow(`/api/marketing_automation/email-templates/${id}`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ name, document }),
            }));
            flash(t('marketing_automation.studio.template.saved', 'Template saved.'), 'success');
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: CONTENT_TABS }), loading ? _jsx(Spinner, {}) : (_jsxs("div", { className: "flex h-[80vh] flex-col gap-3", children: [_jsx(AiReviewBanner, { kind: "template", id: id, origin: origin, reviewedAt: reviewedAt, current: document, onApproved: () => setReviewedAt(new Date().toISOString()) }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Input, { value: name, "aria-label": t('marketing_automation.studio.template.name', 'Template name'), onChange: (event) => setName(event.target.value) }), _jsx(Button, { type: "button", onClick: () => void save(), children: t('marketing_automation.action.save', 'Save') }), _jsx("span", { ...tourAnchorProps('marketing_automation.studio.version-history'), children: _jsx(TemplateVersionHistory, { templateId: id }) })] }), _jsx("div", { className: "min-h-0 flex-1", children: _jsx(EmailStudio, { document: document, onChange: setDocument, hasCatalog: capabilities.hasCatalog, hasAttachments: capabilities.hasAttachments }) })] }))] }) }));
}
