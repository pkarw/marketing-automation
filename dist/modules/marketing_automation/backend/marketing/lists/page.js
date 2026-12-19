'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { FileUploadArea } from "@open-mercato/ui/primitives/file-upload";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { planCsvImport } from "../../../lib/lists/import-plan.js";
const TARGETS = ['email', 'firstName', 'lastName', 'company', 'phone', 'skip'];
export default function ListsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('lists');
    const [rows, setRows] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const [name, setName] = React.useState('');
    const [step, setStep] = React.useState(0);
    const [csv, setCsv] = React.useState('');
    const [listId, setListId] = React.useState('');
    const [consentMode, setConsentMode] = React.useState('pending');
    const [consentSource, setConsentSource] = React.useState('');
    const [mapping, setMapping] = React.useState({});
    const [report, setReport] = React.useState(null);
    const plan = csv ? planCsvImport(csv, mapping) : null;
    const load = React.useCallback(async () => {
        setLoading(true);
        setFailed(false);
        const result = await apiCall('/api/marketing_automation/lists');
        if (result.ok && result.result)
            setRows(result.result.items);
        else
            setFailed(true);
        setLoading(false);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const create = async () => {
        const result = await runMutation(() => apiCallOrThrow('/api/marketing_automation/lists', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name }),
        }));
        setName('');
        if (result.result?.id)
            setListId(result.result.id);
        await load();
    };
    const runImport = async (dryRun) => {
        if (!listId)
            return;
        const result = await runMutation(() => apiCall(`/api/marketing_automation/lists/${listId}/import`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ csv, consentMode, consentSource, dryRun, mapping }),
        }));
        setReport(result.result ?? { error: 'Import failed' });
        if (!dryRun && result.ok)
            await load();
    };
    const steps = [
        { id: 'file', label: t('marketing_automation.lists.step.file', 'File'), status: step === 0 ? 'current' : 'complete' },
        { id: 'map', label: t('marketing_automation.lists.step.map', 'Mapping'), status: step < 1 ? 'pending' : step === 1 ? 'current' : 'complete' },
        { id: 'consent', label: t('marketing_automation.lists.step.consent', 'Consent'), status: step < 2 ? 'pending' : step === 2 ? 'current' : 'complete' },
        { id: 'run', label: t('marketing_automation.lists.step.run', 'Import'), status: step === 3 ? 'current' : 'pending' },
    ];
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: AUDIENCE_TABS }), _jsxs("div", { className: "mb-4 flex items-end gap-2", children: [_jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "list-name", children: t('marketing_automation.lists.name', 'List name') }), _jsx(Input, { id: "list-name", value: name, onChange: (event) => setName(event.target.value) })] }), _jsx(Button, { onClick: () => { void create(); }, disabled: !name.trim(), children: t('marketing_automation.lists.create', 'New list') })] }), loading ? _jsx(Spinner, {}) : null, failed ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: t('marketing_automation.lists.loadFailed', 'Could not load lists.') }) }) : null, !loading && rows.length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.lists.empty', 'No static lists yet.') }) : null, _jsx("ul", { className: "mb-8 space-y-2", children: rows.map((row) => (_jsxs("li", { children: [_jsx(Link, { className: "text-sm underline", href: `/backend/marketing/lists/${row.id}`, children: row.name }), _jsx("span", { className: "ml-2 text-sm text-muted-foreground", children: row.memberCount }), _jsx(Button, { size: "sm", variant: "outline", className: "ml-2", onClick: () => setListId(row.id), children: t('marketing_automation.lists.importInto', 'Import into this list') })] }, row.id))) }), _jsx(StepIndicator, { steps: steps }), _jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.lists.unsubscribedGuard', 'Import never changes Unsubscribed to Subscribed.') }) }), step === 0 ? (_jsxs("div", { className: "mt-3 space-y-3", children: [_jsx(FileUploadArea, { accept: ".csv,text/csv", multiple: false, maxSizeBytes: 10 * 1024 * 1024, heading: t('marketing_automation.lists.drop', 'Drop a CSV file'), description: t('marketing_automation.lists.csvHint', 'CSV files (.csv), up to 10 MB.'), onFilesSelected: (files) => {
                                const file = files[0];
                                if (!file)
                                    return;
                                void file.text().then(setCsv);
                            } }), _jsx(Textarea, { value: csv, onChange: (event) => setCsv(event.target.value), placeholder: t('marketing_automation.lists.paste', 'Or paste CSV') })] })) : null, step === 1 && plan ? (_jsxs("div", { className: "mt-3 space-y-2", children: [plan.headers.map((header) => (_jsxs("div", { className: "flex items-center gap-2", children: [_jsx("span", { className: "w-40 text-sm", children: header }), _jsxs("select", { className: "h-9 rounded-md border px-2 text-sm", value: mapping[header] ?? '', onChange: (event) => setMapping({ ...mapping, [header]: event.target.value }), children: [_jsx("option", { value: "", children: t('marketing_automation.lists.autoMap', 'Auto') }), TARGETS.map((target) => _jsx("option", { value: target, children: target }, target))] })] }, header))), _jsxs("p", { className: "text-sm text-muted-foreground", children: [t('marketing_automation.lists.previewRows', 'First rows'), ": ", plan.rows.slice(0, 5).map((row) => row.email || row.error).join(', ')] }), plan.errors > 0 ? _jsx(Alert, { status: "error", children: _jsxs(AlertDescription, { children: [t('marketing_automation.lists.invalidRows', 'Some rows have an invalid email.'), " ", plan.errors] }) }) : null] })) : null, step === 2 ? (_jsxs("div", { className: "mt-3 space-y-2", children: [_jsx(Button, { type: "button", variant: consentMode === 'pending' ? 'default' : 'outline', onClick: () => setConsentMode('pending'), children: t('marketing_automation.lists.consent.pending', 'No recorded decision') }), _jsx(Button, { type: "button", variant: consentMode === 'subscribed' ? 'default' : 'outline', onClick: () => setConsentMode('subscribed'), children: t('marketing_automation.lists.consent.subscribed', 'Subscribed — I have documented consent') }), _jsx(Input, { value: consentSource, onChange: (event) => setConsentSource(event.target.value), placeholder: t('marketing_automation.lists.consent.source', 'Consent source') }), _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: t('marketing_automation.lists.unsubscribedHardBlock', 'Unsubscribed contacts are never overwritten.') }) })] })) : null, step === 3 ? (_jsxs("div", { className: "mt-3 space-y-2", children: [_jsxs("p", { className: "text-sm", children: [t('marketing_automation.lists.summary', 'Ready to import'), " \u00B7 ", plan?.rows.length ?? 0] }), report ? (_jsxs("ul", { className: "text-sm", children: [_jsxs("li", { children: [t('marketing_automation.lists.imported', 'Imported'), ": ", String(report.imported ?? 0)] }), _jsxs("li", { children: [t('marketing_automation.lists.updated', 'Updated'), ": ", String(report.updated ?? 0)] }), _jsxs("li", { children: [t('marketing_automation.lists.skipped', 'Skipped'), ": ", String(report.skipped ?? 0)] })] })) : null] })) : null, _jsxs("div", { className: "mt-3 flex gap-2", children: [step > 0 ? _jsx(Button, { variant: "outline", onClick: () => setStep(step - 1), children: t('marketing_automation.lists.back', 'Back') }) : null, step < 3 ? _jsx(Button, { onClick: () => setStep(step + 1), disabled: step === 0 && !csv.trim(), children: t('marketing_automation.lists.next', 'Next') }) : null, step === 3 ? _jsx(Button, { variant: "outline", onClick: () => { void runImport(true); }, children: t('marketing_automation.lists.preview', 'Preview') }) : null, step === 3 ? _jsx(Button, { onClick: () => { void runImport(false); }, disabled: consentMode === 'subscribed' && !consentSource.trim(), children: t('marketing_automation.lists.commit', 'Import') }) : null] })] }) }));
}
