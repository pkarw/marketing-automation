'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import type { EmailDocumentV1 } from "../../lib/email/schema.js";
import { documentFromHtml, emptyBlocksDocument } from "../../lib/email/document-edit.js";
import { EmailStudio } from "./EmailStudio.js";
export function EmailStudioModal({ open, subject, bodyHtml, document, hasCatalog, hasAttachments, onClose, onSave, }: {
    open: boolean;
    subject: string;
    bodyHtml: string;
    document?: EmailDocumentV1 | null;
    hasCatalog?: boolean;
    hasAttachments?: boolean;
    onClose: () => void;
    onSave: (next: {
        subject: string;
        bodyHtml: string;
        emailDocument: EmailDocumentV1;
    }) => void;
}) {
    const t = useT();
    const initial = document ?? (bodyHtml ? documentFromHtml(bodyHtml, subject) : emptyBlocksDocument());
    const [draft, setDraft] = React.useState<EmailDocumentV1>(initial);
    React.useEffect(() => { if (open)
        setDraft(initial); }, [open]);
    if (!open)
        return null;
    const locale = draft.defaultLocale;
    const copy = draft.localeOverrides?.[locale];
    return (<div className="fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4">
      <div className="flex h-[90vh] w-full max-w-[1400px] flex-col rounded-xl border border-border bg-card p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-medium text-foreground">{t('marketing_automation.studio.title', 'Email studio')}</div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
            <Button type="button" onClick={() => onSave({
            subject: copy?.subject ?? subject,
            bodyHtml: copy?.bodyHtml ?? bodyHtml,
            emailDocument: draft,
        })}>
              {t('marketing_automation.composer.done', 'Done')}
            </Button>
          </div>
        </div>
        <div className="min-h-0 flex-1">
          <EmailStudio document={draft} onChange={setDraft} hasCatalog={hasCatalog} hasAttachments={hasAttachments}/>
        </div>
      </div>
    </div>);
}
