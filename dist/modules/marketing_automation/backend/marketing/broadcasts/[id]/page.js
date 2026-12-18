'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { BroadcastWizard } from "../../../../components/broadcast/BroadcastWizard.js";
export default function BroadcastEditorPage({ params }) {
    const id = typeof params?.id === 'string' ? params.id : '';
    if (!id)
        return null;
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsx(BroadcastWizard, { campaignId: id }) }) }));
}
