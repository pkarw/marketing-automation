"use client";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { HintText } from "@open-mercato/ui/primitives/hint-text";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
type Policy = {
    enabled: boolean;
    scope: 'tenant' | 'sales_channel';
    max24h: number;
    max7d: number;
    max30d: number | null;
    onLimit: 'defer_until_slot' | 'skip';
    maxDeferHours: number;
    allowHighPriorityOverflow: boolean;
};
export function FatigueGovernancePanel() {
    const t = useT();
    const runMutation = useMarketingMutation('fatigue');
    const [policy, setPolicy] = React.useState<Policy | null>(null);
    const [report, setReport] = React.useState<{
        sent: number;
        deferred: number;
        skipped: number;
    } | null>(null);
    React.useEffect(() => {
        void apiCall<{
            policy: Policy;
            report: {
                sent: number;
                deferred: number;
                skipped: number;
            };
        }>('/api/marketing_automation/settings/fatigue-policy').then((result) => {
            if (result.ok && result.result) {
                setPolicy({
                    enabled: result.result.policy.enabled,
                    scope: result.result.policy.scope ?? 'tenant',
                    max24h: result.result.policy.max24h,
                    max7d: result.result.policy.max7d,
                    max30d: result.result.policy.max30d ?? null,
                    onLimit: result.result.policy.onLimit,
                    maxDeferHours: result.result.policy.maxDeferHours,
                    allowHighPriorityOverflow: result.result.policy.allowHighPriorityOverflow,
                });
                setReport(result.result.report);
            }
        });
    }, []);
    if (!policy)
        return null;
    const save = async () => {
        await runMutation(() => apiCall('/api/marketing_automation/settings/fatigue-policy', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(policy),
        }));
    };
    return (<div className="space-y-3 rounded-lg border p-4">
      <div className="font-medium">{t('marketing_automation.v08.fatigue.title', 'Frequency Governance 2.0')}</div>
      <SwitchField label={t('marketing_automation.v08.fatigue.enabled', 'Shared email, SMS and portal budget')} checked={policy.enabled} onCheckedChange={(checked) => setPolicy({ ...policy, enabled: checked === true })}/>
      {!policy.enabled ? (<HintText>{t('marketing_automation.v08.fatigue.off', 'No global frequency limit. Customer portal preferences and Smart Guards still apply.')}</HintText>) : (<>
          <Label>{t('marketing_automation.v08.fatigue.scope', 'Budget scope')}</Label>
          <Select value={policy.scope} onValueChange={(value) => setPolicy({ ...policy, scope: value as Policy['scope'] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="tenant">{t('marketing_automation.v08.fatigue.scope.global', 'Global for the tenant')}</SelectItem>
              <SelectItem value="sales_channel">{t('marketing_automation.v08.fatigue.scope.perChannel', 'Separate budget per brand')}</SelectItem>
            </SelectContent>
          </Select>
          <div className="grid gap-2 md:grid-cols-3">
            <div>
              <Label>{t('marketing_automation.v08.fatigue.max24h', 'Messages per 24 hours')}</Label>
              <Input type="number" value={policy.max24h} onChange={(event) => setPolicy({ ...policy, max24h: Number(event.target.value) })}/>
            </div>
            <div>
              <Label>{t('marketing_automation.v08.fatigue.max7d', 'Messages per 7 days')}</Label>
              <Input type="number" value={policy.max7d} onChange={(event) => setPolicy({ ...policy, max7d: Number(event.target.value) })}/>
            </div>
            <div>
              <Label>{t('marketing_automation.v08.fatigue.maxDefer', 'Maximum deferral (hours)')}</Label>
              <Input type="number" value={policy.maxDeferHours} onChange={(event) => setPolicy({ ...policy, maxDeferHours: Number(event.target.value) })}/>
            </div>
          </div>
          <Select value={policy.onLimit} onValueChange={(value) => setPolicy({ ...policy, onLimit: value as Policy['onLimit'] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="defer_until_slot">{t('marketing_automation.v08.fatigue.action.defer', 'Move to the next free slot')}</SelectItem>
              <SelectItem value="skip">{t('marketing_automation.v08.fatigue.action.skip', 'Skip immediately')}</SelectItem>
            </SelectContent>
          </Select>
          <HintText>{t('marketing_automation.v08.fatigue.transactional', 'Transactional and double opt-in messages never use this budget.')}</HintText>
        </>)}
      {report ? (<p className="text-sm text-muted-foreground">
          {t('marketing_automation.v08.fatigue.report', 'Last 7 days')}: {report.sent} / {report.deferred} / {report.skipped}
        </p>) : null}
      <Button onClick={() => { void save(); }}>{t('marketing_automation.action.save', 'Save')}</Button>
    </div>);
}
