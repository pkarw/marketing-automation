'use client';
import { useParams } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { BroadcastWizard } from "../../../../components/broadcast/BroadcastWizard.js";
export default function BroadcastEditorPage() {
    const params = useParams<{
        id: string;
    }>();
    const id = params?.id;
    if (!id)
        return null;
    return (<Page>
      <PageBody>
        <BroadcastWizard campaignId={id}/>
      </PageBody>
    </Page>);
}
