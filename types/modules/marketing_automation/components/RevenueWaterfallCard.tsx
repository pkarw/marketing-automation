'use client';
import * as React from "react";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
type Waterfall = {
    available: boolean;
    baseCurrency: string;
    gross: number;
    cancelled: number;
    returns: number;
    creditMemos: number;
    netPaid: number;
    fxEstimatedCount: number;
};
export function RevenueWaterfallCard() {
    const t = useT();
    const [data, setData] = React.useState<Waterfall | null>(null);
    React.useEffect(() => {
        void apiCall<Waterfall>('/api/marketing_automation/revenue/waterfall').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, []);
    if (!data?.available)
        return null;
    return (<TooltipProvider>
      <div className="mt-4 rounded-lg border border-border p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="font-medium">{t('marketing_automation.revenue.waterfall.title', 'True Net Paid Revenue')}</div>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge>{t('marketing_automation.revenue.waterfall.fx', 'Historical FX from order date')}</Badge>
            </TooltipTrigger>
            <TooltipContent>{t('marketing_automation.revenue.waterfall.fxHelp', 'Converted at the order-date rate and reduced by partial returns and posted credit memos.')}</TooltipContent>
          </Tooltip>
        </div>
        <div className="space-y-1 text-sm">
          <div>{t('marketing_automation.revenue.waterfall.gross', 'Gross paid')}: {data.gross.toFixed(2)} {data.baseCurrency}</div>
          <div>{t('marketing_automation.revenue.waterfall.cancelled', 'Cancellations')}: -{data.cancelled.toFixed(2)}</div>
          <div>{t('marketing_automation.revenue.waterfall.returns', 'Returns')}: -{data.returns.toFixed(2)}</div>
          <div>{t('marketing_automation.revenue.waterfall.memos', 'Posted credit memos')}: -{data.creditMemos.toFixed(2)}</div>
          <div className="font-semibold">{t('marketing_automation.revenue.waterfall.net', 'True net paid')}: {data.netPaid.toFixed(2)} {data.baseCurrency}</div>
        </div>
        <Alert className="mt-3">
          <AlertDescription>
            {t('marketing_automation.revenue.waterfall.noDouble', 'Returns and credit memos are not subtracted twice. Draft and void memos are ignored.')}
            {data.fxEstimatedCount > 0 ? ` ${t('marketing_automation.revenue.waterfall.estimated', '{count} orders used an estimated FX rate.').replace('{count}', String(data.fxEstimatedCount))}` : ''}
          </AlertDescription>
        </Alert>
      </div>
    </TooltipProvider>);
}
