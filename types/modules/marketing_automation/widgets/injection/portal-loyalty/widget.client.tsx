"use client";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { PortalCard } from "@open-mercato/ui/portal/components/PortalCard";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
type Summary = {
    account: {
        availablePoints: number;
        pendingPoints: number;
        tierKey: string;
    };
    rewards: Array<{
        id: string;
        name: string;
        pointsCost: number;
    }>;
    progress: number;
    referralCode: string | null;
    config: {
        currencyNames: Record<string, string>;
    };
};
export default function PortalLoyaltyWidget() {
    const t = useT();
    const [data, setData] = React.useState<Summary | null>(null);
    const [code, setCode] = React.useState<string | null>(null);
    const load = React.useCallback(() => {
        void apiCall<Summary>('/api/marketing_automation/portal/loyalty').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    if (!data)
        return null;
    const currency = data.config.currencyNames.en ?? t('marketing_automation.v08.portal.points', 'Points');
    return (<PortalCard>
      <div className="space-y-3 p-4">
        <div className="font-medium">{t('marketing_automation.v08.portal.loyalty.title', 'My points, VIP tier and referrals')}</div>
        <p>{data.account.availablePoints} {currency} · {data.account.tierKey}</p>
        <Progress value={data.progress}/>
        {data.account.availablePoints === 0 ? (<p className="text-sm text-muted-foreground">{t('marketing_automation.v08.portal.loyalty.empty', 'Place an order or invite a friend to earn the first points.')}</p>) : null}
        <div className="space-y-2">
          {data.rewards.map((reward) => (<div key={reward.id} className="flex items-center justify-between gap-2 rounded-md border p-2.5 text-sm">
              <div className="min-w-0">
                <div>{reward.name}</div>
                <div>{reward.pointsCost} {currency}</div>
              </div>
              <Button size="sm" className="shrink-0" disabled={data.account.availablePoints < reward.pointsCost} onClick={() => {
                void apiCall<{
                    code: string;
                }>('/api/marketing_automation/portal/loyalty/redeem', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ rewardId: reward.id }),
                }).then((result) => {
                    if (result.ok && result.result) {
                        setCode(result.result.code);
                        load();
                    }
                });
            }}>
                {t('marketing_automation.v08.portal.loyalty.redeem', 'Redeem code')}
              </Button>
            </div>))}
        </div>
        {code ? <p>{t('marketing_automation.v08.portal.loyalty.code', 'Your code')}: {code}</p> : null}
        {data.referralCode ? <p>{t('marketing_automation.v08.portal.loyalty.referral', 'Referral code')}: {data.referralCode}</p> : null}
      </div>
    </PortalCard>);
}
