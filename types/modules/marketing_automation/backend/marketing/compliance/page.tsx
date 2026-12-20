'use client';
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@open-mercato/ui/primitives/accordion";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type Gate = {
    id: string;
    status: string;
    summary: string;
};
type Report = {
    checkedAt: string;
    score: {
        ready: boolean;
        passed: number;
        total: number;
        badge: string;
    };
    gates: Gate[];
};
function formatWhen(value: string | null | undefined): string {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function CompliancePage() {
    const t = useT();
    const runMutation = useMarketingMutation('compliance');
    const [report, setReport] = React.useState<Report | null>(null);
    const [exportOpen, setExportOpen] = React.useState(false);
    const [format, setFormat] = React.useState('json');
    const [sha, setSha] = React.useState<string | null>(null);
    const load = React.useCallback(() => {
        void apiCall<Report>('/api/marketing_automation/compliance/readiness').then((result) => {
            if (result.ok && result.result)
                setReport(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const statusLabel = (status: string) => {
        if (status === 'pass')
            return t('marketing_automation.compliance.status.pass', 'Passed');
        if (status === 'warning')
            return t('marketing_automation.compliance.status.warning', 'Warning');
        if (status === 'fail')
            return t('marketing_automation.compliance.status.fail', 'Audit error');
        return t('marketing_automation.compliance.status.optional', 'Requires Enterprise module (optional)');
    };
    const gateTitle = (id: string) => ({
        privacy: t('marketing_automation.compliance.gate.privacy', 'Privacy coverage'),
        encryption: t('marketing_automation.compliance.gate.encryption', 'Tenant encryption and KMS'),
        data_exit: t('marketing_automation.compliance.gate.dataExit', 'Data exit readiness'),
        rbac: t('marketing_automation.compliance.gate.rbac', 'RBAC, segregation of duties and SSO'),
        pii_retention: t('marketing_automation.compliance.gate.pii', 'PII redaction and retention'),
    }[id] ?? id);
    if (!report)
        return <Page><PageBody><MarketingSubNav items={OVERVIEW_TABS}/><Skeleton className="h-40"/></PageBody></Page>;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={OVERVIEW_TABS}/>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold">{t('marketing_automation.compliance.title', 'Enterprise compliance and audit (v1.0 RC)')}</h1>
            <p className="text-sm text-muted-foreground">{t('marketing_automation.compliance.subtitle', 'Read-only review of security, encryption and governance guarantees.')}</p>
            <Link className="text-sm underline" href="/backend/marketing/readiness">{t('marketing_automation.compliance.toReadiness', 'Operational readiness')}</Link>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={load}>{t('marketing_automation.compliance.refresh', 'Refresh verification')}</Button>
            <Button onClick={() => setExportOpen(true)}>{t('marketing_automation.compliance.export', 'Export PDF / JSON report')}</Button>
          </div>
        </div>
        <Alert className="mb-4">
          <AlertDescription>
            {report.score.badge === 'audit_ready'
            ? t('marketing_automation.compliance.ready', 'v1.0 Audit Ready')
            : t('marketing_automation.compliance.attention', 'Compliance attention needed')}
            {' · '}
            {t('marketing_automation.compliance.lastScan', 'Last scan')}: {formatWhen(report.checkedAt)}
          </AlertDescription>
        </Alert>
        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" data-tour="marketing_automation.compliance.gates">
          {report.gates.map((gate) => (<div key={gate.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 font-medium">{gateTitle(gate.id)}</div>
                <Badge className="shrink-0 whitespace-nowrap">{statusLabel(gate.status)}</Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{gate.summary}</p>
            </div>))}
        </div>
        <Accordion type="single" collapsible>
          {report.gates.map((gate) => (<AccordionItem key={gate.id} value={gate.id}>
              <AccordionTrigger>{gateTitle(gate.id)}</AccordionTrigger>
              <AccordionContent>{statusLabel(gate.status)} · {gate.summary}</AccordionContent>
            </AccordionItem>))}
        </Accordion>
        <Dialog open={exportOpen} onOpenChange={setExportOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{t('marketing_automation.compliance.export', 'Export PDF / JSON report')}</DialogTitle></DialogHeader>
            <SegmentedControl value={format} onValueChange={setFormat} aria-label={t('marketing_automation.compliance.export', 'Export PDF / JSON report')}>
              <SegmentedControlItem value="pdf">{t('marketing_automation.compliance.exportPdf', 'PDF report for the auditor')}</SegmentedControlItem>
              <SegmentedControlItem value="json">{t('marketing_automation.compliance.exportJson', 'JSON package for archive / SIEM')}</SegmentedControlItem>
            </SegmentedControl>
            <p className="text-sm">{t('marketing_automation.compliance.zeroPii', '0 PII — the evidence pack contains metadata, gate results and a SHA-256 checksum.')}</p>
            {sha ? <p className="break-all text-xs">SHA-256: {sha}</p> : null}
            <DialogFooter>
              <Button onClick={() => {
            void runMutation(() => apiCallOrThrow<{
                sha256: string;
                body: string;
                filename: string;
            }>('/api/marketing_automation/compliance/export', {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ format }),
            })).then((result) => setSha(result.result?.sha256 ?? null));
        }}>{t('marketing_automation.compliance.generate', 'Generate and download')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageBody>
    </Page>);
}
