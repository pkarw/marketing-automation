'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ErrorMessage, LoadingMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { CustomerPicker } from "../../../components/CustomerPicker.js";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { TourTriggerButton } from "../../../components/TourTriggerButton.js";
import { BrandSwitcher, readBrandContext } from "../../../components/BrandSwitcher.js";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
function formatConsentUpdatedAt(value: string | null | undefined): string {
    if (!value)
        return '—';
    const formatted = formatDateTime(value);
    if (formatted)
        return formatted;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
type ConsentRow = {
    subjectEntityId: string;
    displayName: string | null;
    email: string | null;
    channel: string;
    state: 'subscribed' | 'unsubscribed';
    source: string;
    reason: string | null;
    updatedAt: string;
};
type ConsentResponse = {
    items: ConsentRow[];
    total: number;
    counts: {
        subscribed: number;
        unsubscribed: number;
        unrecorded: number;
        people: number;
    };
    unrecordedConsentAllowsSending: boolean;
    legacyUpgrade: boolean;
    searchTruncated?: boolean;
};
export default function ConsentsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('consents');
    const [data, setData] = React.useState<ConsentResponse | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [state, setState] = React.useState('');
    const [channel, setChannel] = React.useState('email');
    const [query, setQuery] = React.useState('');
    const [customerId, setCustomerId] = React.useState('');
    const [decision, setDecision] = React.useState<'subscribed' | 'unsubscribed'>('unsubscribed');
    const [reason, setReason] = React.useState('');
    const [csv, setCsv] = React.useState('');
    const load = React.useCallback(async () => {
        setLoading(true);
        const params = new URLSearchParams({ channel, page: '1', pageSize: '50' });
        if (state)
            params.set('state', state);
        if (query.trim())
            params.set('q', query.trim());
        const salesChannelId = readBrandContext();
        if (salesChannelId)
            params.set('salesChannelId', salesChannelId);
        const response = await apiCall<ConsentResponse>(`/api/marketing_automation/consents?${params.toString()}`);
        if (response.ok && response.result)
            setData(response.result);
        setLoading(false);
    }, [channel, state, query]);
    React.useEffect(() => { void load(); }, [load]);
    const record = async () => {
        if (!customerId)
            return;
        try {
            await runMutation(() => apiCallOrThrow(`/api/marketing_automation/customers/${customerId}/consent`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ channel: 'email', state: decision, reason }),
            }));
            flash(t('marketing_automation.consents.saved', 'Decision recorded.'), 'success');
            await load();
        }
        catch {
            flash(t('marketing_automation.consents.saveFailed', 'Could not record that decision.'), 'error');
        }
    };
    const importList = async () => {
        if (!csv.trim() || !reason.trim())
            return;
        try {
            await runMutation(() => apiCallOrThrow('/api/marketing_automation/consent/import', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ csv, reason }),
            }));
            flash(t('marketing_automation.consents.imported', 'Suppression list imported.'), 'success');
            setCsv('');
            await load();
        }
        catch {
            flash(t('marketing_automation.consents.importFailed', 'Could not import that list.'), 'error');
        }
    };
    const columns = React.useMemo<ColumnDef<ConsentRow>[]>(() => [
        {
            id: 'customer',
            header: t('marketing_automation.consents.column.customer', 'Customer'),
            cell: ({ row }) => (<a className="underline" href={`/backend/marketing/customers/${row.original.subjectEntityId}`}>
          {row.original.displayName || row.original.email || row.original.subjectEntityId}
        </a>),
        },
        { accessorKey: 'channel', header: t('marketing_automation.consents.column.channel', 'Channel'), cell: ({ row }) => t(`marketing_automation.playbooks.channel.${row.original.channel}`, row.original.channel === 'web_push' ? 'Web Push' : row.original.channel) },
        {
            id: 'state',
            header: t('marketing_automation.consents.column.state', 'Status'),
            cell: ({ row }) => (<StatusBadge variant={row.original.state === 'subscribed' ? 'success' : 'warning'}>
          {t(`marketing_automation.audience.consentState.${row.original.state}`, row.original.state)}
        </StatusBadge>),
        },
        { accessorKey: 'source', header: t('marketing_automation.consents.column.source', 'Source') },
        { accessorKey: 'reason', header: t('marketing_automation.consents.column.reason', 'Reason') },
        {
            accessorKey: 'updatedAt',
            header: t('marketing_automation.consents.column.updated', 'Updated'),
            cell: ({ row }) => formatConsentUpdatedAt(row.original.updatedAt),
        },
    ], [t]);
    return (<Page>
      <PageBody>
        <BrandSwitcher onChange={() => { void load(); }}/>
        <MarketingSubNav items={AUDIENCE_TABS}/>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2" data-tour="marketing_automation.consents.undo-banner-area">
          <TourTriggerButton tourId="marketing_automation.privacy-undo"/>
          <a className="text-sm underline" href="/backend/marketing/privacy-compliance" data-tour="marketing_automation.privacy.compliance-tab">
            {t('marketing_automation.v09.privacy.nav', 'Privacy and compliance')}
          </a>
        </div>
        {data?.legacyUpgrade ? (<div className="mb-4 rounded-md border border-amber-400 bg-amber-500/10 p-3 text-sm">
            {t('marketing_automation.consents.legacy', 'No recorded decision currently still allows sending. Change this under Settings.')}
          </div>) : null}
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.consents.subscribed', 'Subscribed')}</div>
            <div className="text-2xl font-semibold tabular-nums">{data?.counts.subscribed ?? '—'}</div>
          </div>
          <div className="rounded-md border border-border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.consents.unsubscribed', 'Unsubscribed / suppression')}</div>
            <div className="text-2xl font-semibold tabular-nums">{data?.counts.unsubscribed ?? '—'}</div>
          </div>
          <div className="rounded-md border border-border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.consents.unrecorded', 'No decision recorded')}</div>
            <div className="text-2xl font-semibold tabular-nums">{data?.counts.unrecorded ?? '—'}</div>
          </div>
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('marketing_automation.consents.search', 'Search name or email')}/>
          <Select value={state || 'any'} onValueChange={(value) => setState(value === 'any' ? '' : value)}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">{t('marketing_automation.consents.anyState', 'Any status')}</SelectItem>
              <SelectItem value="subscribed">{t('marketing_automation.audience.consentState.subscribed', 'Subscribed')}</SelectItem>
              <SelectItem value="unsubscribed">{t('marketing_automation.audience.consentState.unsubscribed', 'Unsubscribed')}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={channel} onValueChange={setChannel}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="email">{t('marketing_automation.playbooks.channel.email', 'Email')}</SelectItem>
              <SelectItem value="sms">{t('marketing_automation.playbooks.channel.sms', 'SMS')}</SelectItem>
              <SelectItem value="push">{t('marketing_automation.consents.channel.push', 'Staff push')}</SelectItem>
              <SelectItem value="whatsapp">{t('marketing_automation.playbooks.channel.whatsapp', 'WhatsApp')}</SelectItem>
              <SelectItem value="web_push">{t('marketing_automation.playbooks.channel.web_push', 'Web Push')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {loading && !data ? <LoadingMessage label={t('marketing_automation.consents.loading', 'Loading consent…')}/> : null}
        <div className="mb-2 text-sm font-medium" data-tour="marketing_automation.consents.status-table">
          {t('marketing_automation.consents.column.state', 'Status')}
        </div>
        {data ? (<DataTable columns={columns} data={data.items}/>) : !loading ? <ErrorMessage label={t('marketing_automation.consents.loadFailed', 'Could not load consent.')}/> : null}
        {data?.searchTruncated ? (<div className="mt-2 text-xs text-muted-foreground">{t('marketing_automation.consents.truncated', 'The search looked at the first 500 matching records.')}</div>) : null}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-2 rounded-md border border-border p-3">
            <div className="text-sm font-medium">{t('marketing_automation.consents.record', 'Record a customer decision')}</div>
            <CustomerPicker value={customerId} onChange={(id) => setCustomerId(id)}/>
            <select className="rounded-md border border-border bg-background px-2 py-1 text-sm" value={decision} onChange={(event) => setDecision(event.target.value as 'subscribed' | 'unsubscribed')}>
              <option value="subscribed">{t('marketing_automation.audience.consentState.subscribed', 'Subscribed')}</option>
              <option value="unsubscribed">{t('marketing_automation.audience.consentState.unsubscribed', 'Unsubscribed')}</option>
            </select>
            <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('marketing_automation.consents.reason', 'Reason')}/>
            <Button type="button" onClick={() => void record()}>{t('marketing_automation.consents.record', 'Record a customer decision')}</Button>
          </div>
          <div className="space-y-2 rounded-md border border-border p-3">
            <div className="text-sm font-medium">{t('marketing_automation.consents.import', 'Import a suppression list')}</div>
            <Label htmlFor="suppression-reason">{t('marketing_automation.consents.reason', 'Reason')}</Label>
            <Input id="suppression-reason" value={reason} onChange={(event) => setReason(event.target.value)}/>
            <Textarea value={csv} onChange={(event) => setCsv(event.target.value)} rows={6} placeholder="email@example.com"/>
            <Button type="button" variant="outline" onClick={() => void importList()}>{t('marketing_automation.consents.import', 'Import a suppression list')}</Button>
          </div>
        </div>
      </PageBody>
    </Page>);
}
