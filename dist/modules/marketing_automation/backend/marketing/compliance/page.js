'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
function formatWhen(value) {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function CompliancePage() {
    const t = useT();
    const runMutation = useMarketingMutation('compliance');
    const [report, setReport] = React.useState(null);
    const [exportOpen, setExportOpen] = React.useState(false);
    const [format, setFormat] = React.useState('json');
    const [sha, setSha] = React.useState(null);
    const load = React.useCallback(() => {
        void apiCall('/api/marketing_automation/compliance/readiness').then((result) => {
            if (result.ok && result.result)
                setReport(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const statusLabel = (status) => {
        if (status === 'pass')
            return t('marketing_automation.compliance.status.pass', 'Passed');
        if (status === 'warning')
            return t('marketing_automation.compliance.status.warning', 'Warning');
        if (status === 'fail')
            return t('marketing_automation.compliance.status.fail', 'Audit error');
        return t('marketing_automation.compliance.status.optional', 'Enterprise (optional)');
    };
    const gateSummary = (gate) => {
        const key = gate.summaryKey ?? ({
            privacy: gate.status === 'pass' ? 'marketing_automation.compliance.summary.privacyPass' : 'marketing_automation.compliance.summary.privacyFail',
            encryption: gate.status === 'pass' ? 'marketing_automation.compliance.summary.encryptionPass' : 'marketing_automation.compliance.summary.encryptionIncomplete',
            data_exit: gate.status === 'fail' ? 'marketing_automation.compliance.summary.dataExitFail' : gate.status === 'pass' ? 'marketing_automation.compliance.summary.dataExitPass' : 'marketing_automation.compliance.summary.dataExitOptional',
            rbac: gate.status === 'pass' ? 'marketing_automation.compliance.summary.rbacPass' : 'marketing_automation.compliance.summary.rbacOptional',
            pii_retention: 'marketing_automation.compliance.summary.piiPass',
        }[gate.id] ?? '');
        const fallback = ({
            'marketing_automation.compliance.summary.privacyPass': 'Privacy coverage is complete',
            'marketing_automation.compliance.summary.privacyFail': 'Some module tables are uncovered',
            'marketing_automation.compliance.summary.encryptionPass': 'Tenant encryption maps cover every PII entity',
            'marketing_automation.compliance.summary.encryptionOff': 'TENANT_DATA_ENCRYPTION is off',
            'marketing_automation.compliance.summary.encryptionIncomplete': 'Encryption map coverage is incomplete',
            'marketing_automation.compliance.summary.dataExitPass': 'Data-exit declaration and enterprise module are ready',
            'marketing_automation.compliance.summary.dataExitOptional': 'Declaration valid; enterprise data-exit module is optional',
            'marketing_automation.compliance.summary.dataExitFail': 'Data-exit declaration is invalid',
            'marketing_automation.compliance.summary.rbacPass': 'SSO/MFA module detected',
            'marketing_automation.compliance.summary.rbacOptional': 'SSO/MFA requires the optional enterprise module',
            'marketing_automation.compliance.summary.piiPass': 'PII masking and retention schedules are declared',
        }[key] ?? gate.summary);
        return key ? t(key, fallback) : fallback;
    };
    const gateTitle = (id) => ({
        privacy: t('marketing_automation.compliance.gate.privacy', 'Privacy coverage'),
        encryption: t('marketing_automation.compliance.gate.encryption', 'Tenant encryption and KMS'),
        data_exit: t('marketing_automation.compliance.gate.dataExit', 'Data exit readiness'),
        rbac: t('marketing_automation.compliance.gate.rbac', 'RBAC, segregation of duties and SSO'),
        pii_retention: t('marketing_automation.compliance.gate.pii', 'PII redaction and retention'),
    }[id] ?? id);
    if (!report)
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsx(Skeleton, { className: "h-40" })] }) });
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsxs("div", { className: "mb-4 flex flex-wrap items-start justify-between gap-2", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.compliance.title', 'Enterprise compliance and audit (v1.0 RC)') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.compliance.subtitle', 'Read-only review of security, encryption and governance guarantees.') }), _jsx(Link, { className: "text-sm underline", href: "/backend/marketing/readiness", children: t('marketing_automation.compliance.toReadiness', 'Operational readiness') })] }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { variant: "outline", onClick: load, children: t('marketing_automation.compliance.refresh', 'Refresh verification') }), _jsx(Button, { onClick: () => setExportOpen(true), children: t('marketing_automation.compliance.export', 'Export PDF / JSON report') })] })] }), _jsx(Alert, { className: "mb-4", children: _jsxs(AlertDescription, { children: [report.score.badge === 'audit_ready'
                                ? t('marketing_automation.compliance.ready', 'v1.0 Audit Ready')
                                : t('marketing_automation.compliance.attention', 'Compliance attention needed'), ' · ', t('marketing_automation.compliance.lastScan', 'Last scan'), ": ", formatWhen(report.checkedAt)] }) }), _jsx("div", { className: "mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3", "data-tour": "marketing_automation.compliance.gates", children: report.gates.map((gate) => (_jsxs("div", { className: "rounded-lg border p-3", children: [_jsxs("div", { className: "flex flex-wrap items-start justify-between gap-2", children: [_jsx("div", { className: "min-w-0 font-medium", children: gateTitle(gate.id) }), _jsx(Badge, { className: "max-w-full whitespace-normal", children: statusLabel(gate.status) })] }), _jsx("p", { className: "mt-2 text-sm text-muted-foreground", children: gateSummary(gate) })] }, gate.id))) }), _jsx(Accordion, { type: "single", collapsible: true, children: report.gates.map((gate) => (_jsxs(AccordionItem, { value: gate.id, children: [_jsx(AccordionTrigger, { children: gateTitle(gate.id) }), _jsxs(AccordionContent, { children: [statusLabel(gate.status), " \u00B7 ", gateSummary(gate)] })] }, gate.id))) }), _jsx(Dialog, { open: exportOpen, onOpenChange: setExportOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.compliance.export', 'Export PDF / JSON report') }) }), _jsxs(SegmentedControl, { value: format, onValueChange: setFormat, "aria-label": t('marketing_automation.compliance.export', 'Export PDF / JSON report'), children: [_jsx(SegmentedControlItem, { value: "pdf", children: t('marketing_automation.compliance.exportPdf', 'PDF report for the auditor') }), _jsx(SegmentedControlItem, { value: "json", children: t('marketing_automation.compliance.exportJson', 'JSON package for archive / SIEM') })] }), _jsx("p", { className: "text-sm", children: t('marketing_automation.compliance.zeroPii', '0 PII — the evidence pack contains metadata, gate results and a SHA-256 checksum.') }), sha ? _jsxs("p", { className: "break-all text-xs", children: ["SHA-256: ", sha] }) : null, _jsx(DialogFooter, { children: _jsx(Button, { onClick: () => {
                                        void runMutation(() => apiCallOrThrow('/api/marketing_automation/compliance/export', {
                                            method: 'POST', headers: { 'content-type': 'application/json' },
                                            body: JSON.stringify({ format }),
                                        })).then((result) => setSha(result.result?.sha256 ?? null));
                                    }, children: t('marketing_automation.compliance.generate', 'Generate and download') }) })] }) })] }) }));
}
