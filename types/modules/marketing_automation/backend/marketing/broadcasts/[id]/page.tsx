'use client';
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { BroadcastWizard } from "../../../../components/broadcast/BroadcastWizard.js";
export default function BroadcastEditorPage({ params }: {
    params?: {
        id?: string;
    };
}) {
    const id = typeof params?.id === 'string' ? params.id : '';
    if (!id)
        return null;
    return (<Page>
      <PageBody>
        <BroadcastWizard campaignId={id}/>
      </PageBody>
    </Page>);
}
