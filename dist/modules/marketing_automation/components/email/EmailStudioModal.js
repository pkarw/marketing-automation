'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { documentFromHtml, emptyBlocksDocument } from "../../lib/email/document-edit.js";
import { EmailStudio } from "./EmailStudio.js";
export function EmailStudioModal({ open, subject, bodyHtml, document, hasCatalog, hasAttachments, onClose, onSave, }) {
    const t = useT();
    const initial = document ?? (bodyHtml ? documentFromHtml(bodyHtml, subject) : emptyBlocksDocument());
    const [draft, setDraft] = React.useState(initial);
    React.useEffect(() => {
        if (open)
            setDraft(initial);
    }, [open]);
    if (!open)
        return null;
    const locale = draft.defaultLocale;
    const copy = draft.localeOverrides?.[locale];
    return (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4", children: _jsxs("div", { className: "flex h-[90vh] w-full max-w-[1400px] flex-col rounded-xl border border-border bg-card p-4 shadow-xl", children: [_jsxs("div", { className: "mb-3 flex items-center justify-between", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t('marketing_automation.studio.title', 'Email studio') }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { type: "button", variant: "outline", onClick: onClose, children: t('marketing_automation.action.cancel', 'Cancel') }), _jsx(Button, { type: "button", onClick: () => onSave({
                                        subject: copy?.subject ?? subject,
                                        bodyHtml: copy?.bodyHtml ?? bodyHtml,
                                        emailDocument: draft,
                                    }), children: t('marketing_automation.composer.done', 'Done') })] })] }), _jsx("div", { className: "min-h-0 flex-1", children: _jsx(EmailStudio, { document: draft, onChange: setDraft, hasCatalog: hasCatalog, hasAttachments: hasAttachments }) })] }) }));
}
