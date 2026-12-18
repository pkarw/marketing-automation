'use client';
import * as React from "react";
import { useParams } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { campaignTabs, MarketingSubNav } from "../../../../../components/MarketingSubNav.js";
import { CustomerPicker } from "../../../../../components/CustomerPicker.js";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "../../../../../components/useMarketingMutation.js";
type Gate = {
    gate: string;
    outcome: string;
    decisive: boolean;
    detail?: {
        matchedAt?: string | null;
        stepId?: string | null;
    };
};
export default function ExplainPage() {
    const t = useT();
    const params = useParams<{
        id: string;
    }>();
    const campaignId = params?.id ?? '';
    const [customerId, setCustomerId] = React.useState('');
    const [gates, setGates] = React.useState<Gate[]>([]);
    useMarketingMutation('explain', campaignId);
    const run = async () => {
        const result = await apiCall<{
            gates?: Gate[];
        }>(`/api/marketing_automation/campaigns/${campaignId}/explain`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ subjectEntityId: customerId }),
        });
        if (result.ok)
            setGates(result.result?.gates ?? []);
    };
    return (<Page>
      <PageBody>
        <MarketingSubNav items={campaignTabs(campaignId)}/>
        <div className="mb-3 flex items-center gap-2">
          <CustomerPicker value={customerId} onChange={(id) => setCustomerId(id)}/>
          <Button type="button" disabled={!customerId} onClick={() => void run()}>{t('marketing_automation.explain.run', 'Explain')}</Button>
        </div>
        <ul className="space-y-2">
          {gates.map((gate) => (<li key={gate.gate} className="rounded-md border border-border px-3 py-2 text-sm">
              <span className="font-medium text-foreground">{t(`marketing_automation.explain.gate.${gate.gate}`, gate.gate)}</span>
              {' · '}
              {t(`marketing_automation.explain.outcome.${gate.outcome}`, gate.outcome)}
              {gate.gate === 'exit' ? (<span className="text-muted-foreground">
                  {` · ${t('marketing_automation.explain.matchedAt', 'Matched at')} ${gate.detail?.matchedAt ?? '—'} · ${t('marketing_automation.explain.step', 'Step')} ${gate.detail?.stepId ?? '—'}`}
                </span>) : null}
            </li>))}
        </ul>
      </PageBody>
    </Page>);
}
