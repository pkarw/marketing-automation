"use client";
import * as React from "react";
import { PortalCard } from "@open-mercato/ui/portal/components/PortalCard";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
type Summary = {
    ledger: Array<{
        id: string;
        delta: number;
        kind: string;
        createdAt: string;
    }>;
    redemptions: Array<{
        id: string;
        couponCode: string | null;
        status: string;
    }>;
};
export default function PortalLoyaltyHistoryWidget() {
    const t = useT();
    const [data, setData] = React.useState<Summary | null>(null);
    React.useEffect(() => {
        void apiCall<Summary>('/api/marketing_automation/portal/loyalty').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, []);
    if (!data)
        return null;
    return (<div className="mt-4">
      <PortalCard>
        <div className="space-y-3 p-4">
          <div className="font-medium">{t('marketing_automation.v08.portal.history.title', 'Points history and coupons')}</div>
          <ul className="text-sm">
            {data.redemptions.map((row) => (<li key={row.id}>{row.couponCode ?? '—'} · {row.status}</li>))}
          </ul>
          <ul className="text-sm">
            {data.ledger.map((row) => (<li key={row.id}>{row.createdAt.slice(0, 10)} · {row.kind} · {row.delta}</li>))}
          </ul>
        </div>
      </PortalCard>
    </div>);
}
