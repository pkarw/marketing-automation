'use client';
import * as React from "react";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Button } from "@open-mercato/ui/primitives/button";
import { Label } from "@open-mercato/ui/primitives/label";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Input } from "@open-mercato/ui/primitives/input";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
type Status = {
    salesPresent: boolean;
    policy: {
        enabled: boolean;
        graceDays: number;
        minAmount: number;
        entityScope: 'company_and_contacts' | 'person_only';
        action: 'pause_until_paid' | 'skip_step' | 'exit_journey';
        allowQuoteFollowup: boolean;
    };
    lastSweptAt: string | null;
    lastSweepCustomers: number;
    skippedUnlinkedInvoices: number;
    lastSweepError: string | null;
    activeCustomers: number;
    stale: boolean;
};
export function InvoiceGuardPanel() {
    const t = useT();
    const runMutation = useMarketingMutation('invoice-guard');
    const [data, setData] = React.useState<Status | null>(null);
    const [saving, setSaving] = React.useState(false);
    const load = React.useCallback(async () => {
        const result = await apiCall<Status>('/api/marketing_automation/guards/invoice');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    if (!data)
        return <Spinner />;
    if (!data.salesPresent) {
        return <EmptyState title={t('marketing_automation.v09.guards.invoice.salesMissing', 'The Sales module is required for Overdue Invoice Guard.')}/>;
    }
    const save = async (patch: Partial<Status['policy']>) => {
        setSaving(true);
        await runMutation(async () => {
            await apiCallOrThrow('/api/marketing_automation/guards/invoice', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(patch),
            });
        });
        await load();
        setSaving(false);
    };
    return (<div className="space-y-3 rounded-md border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="font-medium">{t('marketing_automation.v09.guards.invoice.title', 'Overdue Invoice Guard')}</div>
          <p className="text-sm text-muted-foreground">{t('marketing_automation.v09.guards.invoice.help', 'Holds promotional and upsell campaigns while a customer has an unpaid invoice past its due date. Transactional, dunning and DOI mail still go out.')}</p>
        </div>
        <Switch checked={data.policy.enabled} onCheckedChange={(enabled) => void save({ enabled })}/>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge variant={data.stale ? 'warning' : 'success'}>
          {data.lastSweptAt
            ? t('marketing_automation.v09.guards.invoice.lastSweep', 'Last invoice check') + `: ${formatDateTime(data.lastSweptAt) ?? data.lastSweptAt}`
            : t('marketing_automation.v09.guards.invoice.neverSwept', 'No invoice sweep yet')}
        </StatusBadge>
        <span>{t('marketing_automation.v09.guards.invoice.activeCustomers', 'Customers on hold')}: {data.activeCustomers}</span>
        <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void runMutation(async () => {
            await apiCallOrThrow('/api/marketing_automation/guards/invoice/sweep', { method: 'POST' });
            await load();
        })}>
          {t('marketing_automation.v09.guards.invoice.sweepNow', 'Check now')}
        </Button>
      </div>
      {data.stale ? (<Alert status="warning"><AlertDescription>{t('marketing_automation.v09.guards.invoice.stale', 'The invoice sweep has not run in the last hour. Open Diagnostics if this continues.')}</AlertDescription></Alert>) : null}
      {data.skippedUnlinkedInvoices > 0 ? (<p className="text-xs text-muted-foreground">{t('marketing_automation.v09.guards.invoice.unlinked', 'Invoices without a linked order skipped')}: {data.skippedUnlinkedInvoices}</p>) : null}
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label>{t('marketing_automation.v09.guards.invoice.graceDays', 'Days after the due date')}</Label>
          <Input type="number" min={0} max={90} value={data.policy.graceDays} onChange={(event) => setData({ ...data, policy: { ...data.policy, graceDays: Number(event.target.value) } })} onBlur={() => void save({ graceDays: data.policy.graceDays })}/>
        </div>
        <div>
          <Label>{t('marketing_automation.v09.guards.invoice.minAmount', 'Minimum outstanding amount')}</Label>
          <Input type="number" min={0} value={data.policy.minAmount} onChange={(event) => setData({ ...data, policy: { ...data.policy, minAmount: Number(event.target.value) } })} onBlur={() => void save({ minAmount: data.policy.minAmount })}/>
        </div>
      </div>
      <RadioGroup value={data.policy.entityScope} onValueChange={(entityScope) => void save({ entityScope: entityScope as Status['policy']['entityScope'] })}>
        <label className="flex items-center gap-2 text-sm"><Radio value="company_and_contacts"/>{t('marketing_automation.v09.guards.invoice.companyScope', 'Whole B2B company and linked people')}</label>
        <label className="flex items-center gap-2 text-sm"><Radio value="person_only"/>{t('marketing_automation.v09.guards.invoice.personScope', 'Only the person on the order')}</label>
      </RadioGroup>
      <div>
        <Label>{t('marketing_automation.v09.guards.invoice.action', 'Default promotional behaviour')}</Label>
        <Select value={data.policy.action} onValueChange={(action) => void save({ action: action as Status['policy']['action'] })}>
          <SelectTrigger className="w-80"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="pause_until_paid">{t('marketing_automation.v09.guards.invoice.pause', 'Pause until the invoice is paid')}</SelectItem>
            <SelectItem value="skip_step">{t('marketing_automation.v09.guards.invoice.skip', 'Skip the promotional step')}</SelectItem>
            <SelectItem value="exit_journey">{t('marketing_automation.v09.guards.invoice.exit', 'Exit the journey immediately')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>);
}
