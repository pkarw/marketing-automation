'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
type Detail = {
    name: string;
    memberCount: number;
    members: Array<{
        id: string;
        email: string;
        consentStatus: string;
    }>;
};
export default function ListDetailPage({ params }: {
    params: {
        id: string;
    };
}) {
    const t = useT();
    const id = params.id;
    const [data, setData] = React.useState<Detail | null>(null);
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => {
        void apiCall<Detail>(`/api/marketing_automation/lists/${id}`).then((result) => {
            if (result.ok && result.result)
                setData(result.result);
            else
                setFailed(true);
        });
    }, [id]);
    return (<Page>
      <PageBody>
        <MarketingSubNav items={AUDIENCE_TABS}/>
        {failed ? <Alert status="error"><AlertDescription>{t('marketing_automation.lists.loadFailed', 'Could not load lists.')}</AlertDescription></Alert> : null}
        {!data && !failed ? <Spinner /> : null}
        {data ? (<div className="space-y-3">
            <h1 className="text-lg font-semibold">{data.name}</h1>
            <p className="text-sm text-muted-foreground">{data.memberCount}</p>
            <ul className="space-y-1 text-sm">
              {data.members.map((member) => (<li key={member.id} className="flex items-center gap-2">
                  <span>{member.email}</span>
                  <StatusBadge variant={member.consentStatus === 'unsubscribed' ? 'error' : member.consentStatus === 'subscribed' ? 'success' : 'neutral'}>
                    {member.consentStatus}
                  </StatusBadge>
                </li>))}
            </ul>
          </div>) : null}
      </PageBody>
    </Page>);
}
