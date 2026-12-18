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
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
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
    const [preview, setPreview] = React.useState('');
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
            body: JSON.stringify({ csv, consentMode, consentSource, dryRun }),
        }));
        setPreview(JSON.stringify(result.result ?? result, null, 2));
        if (!dryRun && result.ok)
            await load();
    };
    const steps = [
        { id: 'file', label: t('marketing_automation.lists.step.file', 'File'), status: step === 0 ? 'current' : 'complete' },
        { id: 'map', label: t('marketing_automation.lists.step.map', 'Mapping'), status: step < 1 ? 'pending' : step === 1 ? 'current' : 'complete' },
        { id: 'consent', label: t('marketing_automation.lists.step.consent', 'Consent'), status: step < 2 ? 'pending' : step === 2 ? 'current' : 'complete' },
        { id: 'run', label: t('marketing_automation.lists.step.run', 'Import'), status: step === 3 ? 'current' : 'pending' },
    ];
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: AUDIENCE_TABS }), _jsxs("div", { className: "mb-4 flex items-end gap-2", children: [_jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "list-name", children: t('marketing_automation.lists.name', 'List name') }), _jsx(Input, { id: "list-name", value: name, onChange: (event) => setName(event.target.value) })] }), _jsx(Button, { onClick: () => { void create(); }, disabled: !name.trim(), children: t('marketing_automation.lists.create', 'New list') })] }), loading ? _jsx(Spinner, {}) : null, failed ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: t('marketing_automation.lists.loadFailed', 'Could not load lists.') }) }) : null, !loading && rows.length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.lists.empty', 'No static lists yet.') }) : null, _jsx("ul", { className: "mb-8 space-y-2", children: rows.map((row) => (_jsxs("li", { children: [_jsx(Link, { className: "text-sm underline", href: `/backend/marketing/lists/${row.id}`, children: row.name }), _jsx("span", { className: "ml-2 text-sm text-muted-foreground", children: row.memberCount })] }, row.id))) }), _jsx(StepIndicator, { steps: steps }), _jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.lists.unsubscribedGuard', 'Import never changes Unsubscribed to Subscribed.') }) }), step === 0 ? (_jsx(Textarea, { value: csv, onChange: (event) => setCsv(event.target.value), placeholder: "email,first_name" })) : null, step === 2 ? (_jsxs("div", { className: "space-y-2", children: [_jsx(Button, { type: "button", variant: consentMode === 'pending' ? 'default' : 'outline', onClick: () => setConsentMode('pending'), children: t('marketing_automation.lists.consent.pending', 'No recorded decision') }), _jsx(Button, { type: "button", variant: consentMode === 'subscribed' ? 'default' : 'outline', onClick: () => setConsentMode('subscribed'), children: t('marketing_automation.lists.consent.subscribed', 'Subscribed — I have documented consent') }), consentMode === 'subscribed' ? (_jsx(Input, { value: consentSource, onChange: (event) => setConsentSource(event.target.value), placeholder: t('marketing_automation.lists.consent.source', 'Consent source') })) : null, _jsx(Label, { htmlFor: "import-list", children: t('marketing_automation.lists.target', 'Target list') }), _jsx(Input, { id: "import-list", value: listId, onChange: (event) => setListId(event.target.value) })] })) : null, _jsxs("div", { className: "mt-3 flex gap-2", children: [step > 0 ? _jsx(Button, { variant: "outline", onClick: () => setStep(step - 1), children: t('marketing_automation.lists.back', 'Back') }) : null, step < 3 ? _jsx(Button, { onClick: () => setStep(step + 1), children: t('marketing_automation.lists.next', 'Next') }) : null, step === 3 ? _jsx(Button, { variant: "outline", onClick: () => { void runImport(true); }, children: t('marketing_automation.lists.preview', 'Preview') }) : null, step === 3 ? _jsx(Button, { onClick: () => { void runImport(false); }, children: t('marketing_automation.lists.commit', 'Import') }) : null] }), preview ? _jsx("pre", { className: "mt-3 overflow-auto text-xs", children: preview }) : null] }) }));
}
