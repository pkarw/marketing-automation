'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { Button } from "@open-mercato/ui/primitives/button";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { CustomerPicker } from "../../../components/CustomerPicker.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { csvCell } from "../../../lib/csv-cell.js";
type ExportRow = {
    id: string;
    scopeKind: string;
    subjectEntityId: string | null;
    format: string;
    fileSha256: string;
    createdAt: string;
};
function toCsv(payload: unknown): string {
    if (!payload || typeof payload !== 'object')
        return '';
    const record = payload as Record<string, unknown>;
    const rows: string[][] = [['section', 'field', 'value']];
    for (const [section, value] of Object.entries(record)) {
        if (Array.isArray(value)) {
            value.forEach((item, index) => {
                rows.push([section, String(index), typeof item === 'object' ? JSON.stringify(item) : String(item)]);
            });
        }
        else {
            rows.push([section, '', typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')]);
        }
    }
    return rows.map((row) => row.map((cell) => csvCell(cell)).join(',')).join('\n');
}
export default function PrivacyCompliancePage() {
    const t = useT();
    const runMutation = useMarketingMutation('privacy-compliance');
    const [scopeKind, setScopeKind] = React.useState<'subject' | 'tenant'>('subject');
    const [format, setFormat] = React.useState<'zip' | 'pdf'>('zip');
    const [subjectId, setSubjectId] = React.useState('');
    const [data, setData] = React.useState<{
        retainedHashes: number;
        exports: ExportRow[];
    } | null>(null);
    const load = React.useCallback(async () => {
        const result = await apiCall<{
            retainedHashes: number;
            exports: ExportRow[];
        }>('/api/marketing_automation/privacy-compliance');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const downloadPack = React.useCallback(async (row: ExportRow) => {
        const result = await apiCall<{
            id: string;
            format: string;
            payload: unknown;
        }>(`/api/marketing_automation/privacy-compliance/export/${row.id}`);
        if (!result.ok || !result.result)
            return;
        const asCsv = row.format === 'csv';
        const body = asCsv ? toCsv(result.result.payload) : JSON.stringify(result.result.payload, null, 2);
        const blob = new Blob([body], { type: asCsv ? 'text/csv;charset=utf-8' : 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `gdpr-pke-audit-pack-${row.id}.${asCsv ? 'csv' : 'json'}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }, []);
    const columns = React.useMemo<ColumnDef<ExportRow>[]>(() => [
        { accessorKey: 'createdAt', header: t('marketing_automation.v09.privacy.when', 'Generated'), cell: ({ row }) => formatDateTime(row.original.createdAt) ?? '' },
        { accessorKey: 'scopeKind', header: t('marketing_automation.v09.privacy.scope', 'Scope'), cell: ({ row }) => row.original.scopeKind === 'tenant' ? t('marketing_automation.v09.privacy.tenant', 'Whole organization') : t('marketing_automation.v09.privacy.dsar', 'One contact (DSAR)') },
        { accessorKey: 'format', header: t('marketing_automation.v09.privacy.format', 'Format') },
        { accessorKey: 'fileSha256', header: 'SHA-256' },
        {
            id: 'download',
            header: t('marketing_automation.v09.privacy.download', 'Download'),
            cell: ({ row }) => (<Button size="sm" variant="outline" onClick={() => void downloadPack(row.original)}>
          {t('marketing_automation.v09.privacy.download', 'Download')}
        </Button>),
        },
    ], [downloadPack, t]);
    if (!data)
        return <Page><PageBody><Spinner /></PageBody></Page>;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <h1 className="mb-3 text-lg font-semibold">{t('marketing_automation.v09.privacy.title', 'Privacy and compliance')}</h1>
        <div className="mb-4 space-y-3 rounded-md border border-border p-4">
          <SegmentedControl value={scopeKind} onValueChange={(value) => setScopeKind(value as 'subject' | 'tenant')}>
            <SegmentedControlItem value="subject">{t('marketing_automation.v09.privacy.dsar', 'One contact (DSAR)')}</SegmentedControlItem>
            <SegmentedControlItem value="tenant">{t('marketing_automation.v09.privacy.tenant', 'Whole organization')}</SegmentedControlItem>
          </SegmentedControl>
          {scopeKind === 'subject' ? <CustomerPicker value={subjectId} onChange={setSubjectId}/> : null}
          <RadioGroup value={format} onValueChange={(value) => setFormat(value as 'zip' | 'pdf')}>
            <label className="flex items-center gap-2 text-sm"><Radio value="zip"/>{t('marketing_automation.v09.privacy.zip', 'Audit ZIP (signed JSON)')}</label>
            <label className="flex items-center gap-2 text-sm"><Radio value="pdf"/>PDF</label>
          </RadioGroup>
          <Button type="button" data-tour="marketing_automation.privacy.audit-export-button" onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/privacy-compliance/export', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ scopeKind, subjectEntityId: subjectId || null, format }),
        })).then(() => load())}>
            {t('marketing_automation.v09.privacy.generate', 'Generate GDPR / PKE proof pack')}
          </Button>
        </div>
        <Alert>
          <AlertDescription>
            {t('marketing_automation.v09.privacy.retention', 'After erasure the module keeps only an irreversible SHA-256 suppression hash with reason legal_retention, so the person is not mailed or advertised to again.')}
          </AlertDescription>
        </Alert>
        <div className="my-3 flex gap-2">
          <StatusBadge variant="success">{t('marketing_automation.v09.privacy.registry', 'GDPR Privacy Registry')}</StatusBadge>
          <StatusBadge variant="success">{t('marketing_automation.v09.privacy.dataExit', 'Data Exit Policy')}</StatusBadge>
          <StatusBadge variant="neutral">{data.retainedHashes} {t('marketing_automation.v09.privacy.hashes', 'retained hashes')}</StatusBadge>
        </div>
        <DataTable title={t('marketing_automation.v09.privacy.history', 'Recent audit packs')} columns={columns} data={data.exports}/>
      </PageBody>
    </Page>);
}
