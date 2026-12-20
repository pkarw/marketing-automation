'use client';
import * as React from "react";
import Link from "next/link";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@open-mercato/ui/primitives/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Checkbox } from "@open-mercato/ui/primitives/checkbox";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
type Pool = {
    id: string;
    name: string;
    poolType: string;
    sendingDomain: string | null;
    bimiStatus: string;
    vmcStatus: string;
    postmasterReputation: string | null;
    sndsStatus: string | null;
    circuitStatus: string;
};
export function SenderPoolsPanel() {
    const t = useT();
    const runMutation = useMarketingMutation('sender-pools');
    const [pools, setPools] = React.useState<Pool[]>([]);
    const [open, setOpen] = React.useState(false);
    const [resume, setResume] = React.useState<Pool | null>(null);
    const [name, setName] = React.useState('');
    const [poolType, setPoolType] = React.useState<'transactional' | 'marketing'>('marketing');
    const [domain, setDomain] = React.useState('');
    const [note, setNote] = React.useState('');
    const [smtpOk, setSmtpOk] = React.useState(false);
    const [campaignOk, setCampaignOk] = React.useState(false);
    const [soft, setSoft] = React.useState(true);
    const load = React.useCallback(() => {
        void apiCall<{
            items: Pool[];
        }>('/api/marketing_automation/deliverability/sender-pools').then((result) => {
            if (result.ok && result.result?.items)
                setPools(result.result.items);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const typeLabel = (value: string) => value === 'transactional'
        ? t('marketing_automation.deliverability.pools.transactional', 'Transactional (isolated)')
        : t('marketing_automation.deliverability.pools.marketing', 'Marketing / bulk');
    const bimiLabel = (value: string | null | undefined) => {
        const key = (value ?? 'missing').toLowerCase();
        const labels: Record<string, string> = {
            missing: t('marketing_automation.deliverability.bimi.status.missing', 'Missing'),
            svg_error: t('marketing_automation.deliverability.bimi.status.svgError', 'SVG error'),
            active_vmc: t('marketing_automation.deliverability.bimi.status.activeVmc', 'Active with VMC'),
            missing_vmc: t('marketing_automation.deliverability.bimi.status.missingVmc', 'BIMI ready, VMC missing'),
            verified: t('marketing_automation.deliverability.bimi.status.verified', 'Verified'),
            valid: t('marketing_automation.deliverability.bimi.status.valid', 'Valid'),
            unchecked: t('marketing_automation.deliverability.bimi.status.unchecked', 'Not checked yet'),
            pending: t('marketing_automation.deliverability.bimi.status.pending', 'Check pending'),
            invalid: t('marketing_automation.deliverability.bimi.status.invalid', 'Invalid'),
            error: t('marketing_automation.deliverability.bimi.status.error', 'Check failed'),
            ok: t('marketing_automation.deliverability.bimi.status.ok', 'Record found'),
        };
        return labels[key] ?? t('marketing_automation.deliverability.bimi.status.unknown', 'Unknown BIMI status');
    };
    const vmcLabel = (value: string | null | undefined) => {
        const key = (value ?? 'missing').toLowerCase();
        const labels: Record<string, string> = {
            ok: t('marketing_automation.deliverability.bimi.vmc.ok', 'VMC valid'),
            missing: t('marketing_automation.deliverability.bimi.vmc.missing', 'VMC missing'),
            expired: t('marketing_automation.deliverability.bimi.vmc.expired', 'VMC expired'),
            verified: t('marketing_automation.deliverability.bimi.vmc.verified', 'VMC verified'),
            valid: t('marketing_automation.deliverability.bimi.vmc.valid', 'VMC valid'),
            unchecked: t('marketing_automation.deliverability.bimi.vmc.unchecked', 'VMC not checked'),
            pending: t('marketing_automation.deliverability.bimi.vmc.pending', 'VMC check pending'),
            invalid: t('marketing_automation.deliverability.bimi.vmc.invalid', 'VMC invalid'),
            error: t('marketing_automation.deliverability.bimi.vmc.error', 'VMC check failed'),
        };
        return labels[key] ?? t('marketing_automation.deliverability.bimi.vmc.unknown', 'Unknown VMC status');
    };
    const circuitLabel = (pool: Pool) => {
        if (pool.circuitStatus === 'tripped')
            return t('marketing_automation.deliverability.circuitBreaker.tripped', 'Paused (bounce spike)');
        if (pool.poolType === 'transactional')
            return t('marketing_automation.deliverability.circuitBreaker.alertOnly', 'Alert only (transactional)');
        return t('marketing_automation.deliverability.circuitBreaker.ok', 'Active (OK)');
    };
    const columns = React.useMemo<ColumnDef<Pool>[]>(() => [
        { id: 'name', header: t('marketing_automation.deliverability.pools.name', 'Pool and type'), cell: ({ row }) => <div><div className="font-medium">{row.original.name}</div><Badge>{typeLabel(row.original.poolType)}</Badge></div> },
        { accessorKey: 'sendingDomain', header: t('marketing_automation.deliverability.pools.domain', 'Sending domain') },
        { id: 'bimi', header: t('marketing_automation.deliverability.bimi.col', 'BIMI / VMC'), cell: ({ row }) => `${bimiLabel(row.original.bimiStatus)} · ${vmcLabel(row.original.vmcStatus)}` },
        { id: 'rep', header: t('marketing_automation.deliverability.pools.reputation', 'Postmaster / SNDS'), cell: ({ row }) => `${row.original.postmasterReputation ?? '—'} · ${row.original.sndsStatus ?? '—'}` },
        { id: 'circuit', header: t('marketing_automation.deliverability.circuitBreaker.col', 'Circuit breaker'), cell: ({ row }) => circuitLabel(row.original) },
        { id: 'actions', header: t('marketing_automation.deliverability.pools.actions', 'Actions'), cell: ({ row }) => (<div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/sender-pools/${row.original.id}/check-bimi`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dnsTxt: 'v=BIMI1', svg: '<svg baseProfile="tiny-ps"></svg>' }) })).then(() => load())}>{t('marketing_automation.deliverability.bimi.check', 'Check BIMI')}</Button>
        {row.original.circuitStatus === 'tripped' ? <Button size="sm" variant="destructive" onClick={() => setResume(row.original)}>{t('marketing_automation.deliverability.circuitBreaker.resume', 'Resume pool')}</Button> : null}
      </div>) },
    ], [t]);
    return (<div className="space-y-4">
      <Alert>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>{t('marketing_automation.deliverability.pools.dnsHint', 'Check SPF, DKIM and DMARC in the channel wizard.')}</span>
          <Button size="sm" variant="outline" asChild><Link href="/backend/marketing/channels">{t('marketing_automation.deliverability.pools.openDns', 'Open DNS tester')}</Link></Button>
        </AlertDescription>
      </Alert>
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)} data-tour="marketing_automation.deliverability.pools">{t('marketing_automation.deliverability.pools.add', 'Add sender pool')}</Button>
      </div>
      <div className="overflow-x-auto">
        <DataTable columns={columns} data={pools}/>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetHeader><SheetTitle>{t('marketing_automation.deliverability.pools.add', 'Add sender pool')}</SheetTitle></SheetHeader>
          <div className="space-y-3 p-4">
            <Label htmlFor="pool-name">{t('marketing_automation.deliverability.pools.name', 'Pool and type')}</Label>
            <Input id="pool-name" value={name} onChange={(event) => setName(event.target.value)}/>
            <RadioGroup value={poolType} onValueChange={(value) => setPoolType(value as 'transactional' | 'marketing')}>
              <label className="flex items-center gap-2 text-sm"><Radio value="transactional"/>{t('marketing_automation.deliverability.pools.transactional', 'Transactional (isolated)')}</label>
              <label className="flex items-center gap-2 text-sm"><Radio value="marketing"/>{t('marketing_automation.deliverability.pools.marketing', 'Marketing / bulk')}</label>
            </RadioGroup>
            {poolType === 'transactional' ? <Alert><AlertDescription>{t('marketing_automation.deliverability.pools.txLock', 'Transactional pools are never auto-paused, so invoices and password resets keep flowing.')}</AlertDescription></Alert> : null}
            <Label htmlFor="pool-domain">{t('marketing_automation.deliverability.pools.domain', 'Sending domain')}</Label>
            <Input id="pool-domain" value={domain} onChange={(event) => setDomain(event.target.value)}/>
            <Select defaultValue="alert_only">
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="alert_only">{t('marketing_automation.deliverability.circuitBreaker.alertOnly', 'Alert only (transactional)')}</SelectItem>
                <SelectItem value="fallback">{t('marketing_automation.deliverability.pools.fallback', 'Automatic fallback channel')}</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => {
            void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sender-pools', {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ name, poolType, sendingDomain: domain, circuitMode: poolType === 'transactional' ? 'alert_only' : 'auto_pause' }),
            })).then(() => { setOpen(false); load(); });
        }}>{t('marketing_automation.deliverability.pools.save', 'Save pool')}</Button>
          </div>
        </SheetContent>
      </Sheet>
      <Dialog open={Boolean(resume)} onOpenChange={(value) => { if (!value)
        setResume(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('marketing_automation.deliverability.circuitBreaker.resume', 'Resume pool')}</DialogTitle></DialogHeader>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={smtpOk} onCheckedChange={(value) => setSmtpOk(value === true)}/>{t('marketing_automation.deliverability.circuitBreaker.checkSmtp', 'I reviewed the SMTP codes and the bounce or complaint cause.')}</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={campaignOk} onCheckedChange={(value) => setCampaignOk(value === true)}/>{t('marketing_automation.deliverability.circuitBreaker.checkCampaign', 'I checked or paused the suspicious campaign or segment.')}</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={soft} onCheckedChange={setSoft}/>{t('marketing_automation.deliverability.circuitBreaker.soft', 'Resume at 25% throughput for 60 minutes')}</label>
          <Textarea value={note} onChange={(event) => setNote(event.target.value)}/>
          <DialogFooter>
            <Button disabled={!smtpOk || !campaignOk || note.trim().length < 10} onClick={() => {
            if (!resume)
                return;
            void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/sender-pools/${resume.id}/circuit-breaker/resume`, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ note, smtpReviewed: true, campaignReviewed: true, softResume: soft }),
            })).then(() => { setResume(null); load(); });
        }}>{t('marketing_automation.deliverability.circuitBreaker.confirmResume', 'Confirm and resume pool')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>);
}
