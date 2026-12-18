'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import { useParams } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { BroadcastWizard } from "../../../../components/broadcast/BroadcastWizard.js";
export default function BroadcastEditorPage() {
    const params = useParams();
    const id = params?.id;
    if (!id)
        return null;
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsx(BroadcastWizard, { campaignId: id }) }) }));
}
