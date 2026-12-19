'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { CustomerPicker } from "../../../components/CustomerPicker.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
export default function PrivacyCompliancePage() {
    const t = useT();
    const runMutation = useMarketingMutation('privacy-compliance');
    const [scopeKind, setScopeKind] = React.useState('subject');
    const [format, setFormat] = React.useState('zip');
    const [subjectId, setSubjectId] = React.useState('');
    const [data, setData] = React.useState(null);
    const load = React.useCallback(async () => {
        const result = await apiCall('/api/marketing_automation/privacy-compliance');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const columns = React.useMemo(() => [
        { accessorKey: 'createdAt', header: t('marketing_automation.v09.privacy.when', 'Generated') },
        { accessorKey: 'scopeKind', header: t('marketing_automation.v09.privacy.scope', 'Scope') },
        { accessorKey: 'format', header: t('marketing_automation.v09.privacy.format', 'Format') },
        { accessorKey: 'fileSha256', header: 'SHA-256' },
    ], [t]);
    if (!data)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx("h1", { className: "mb-3 text-lg font-semibold", children: t('marketing_automation.v09.privacy.title', 'Privacy and compliance') }), _jsxs("div", { className: "mb-4 space-y-3 rounded-md border border-border p-4", children: [_jsxs(SegmentedControl, { value: scopeKind, onValueChange: (value) => setScopeKind(value), children: [_jsx(SegmentedControlItem, { value: "subject", children: t('marketing_automation.v09.privacy.dsar', 'One contact (DSAR)') }), _jsx(SegmentedControlItem, { value: "tenant", children: t('marketing_automation.v09.privacy.tenant', 'Whole organization') })] }), scopeKind === 'subject' ? _jsx(CustomerPicker, { value: subjectId, onChange: setSubjectId }) : null, _jsxs(RadioGroup, { value: format, onValueChange: (value) => setFormat(value), children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "zip" }), t('marketing_automation.v09.privacy.zip', 'Audit ZIP (signed JSON)')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "pdf" }), "PDF"] })] }), _jsx(Button, { type: "button", onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/privacy-compliance/export', {
                                method: 'POST',
                                headers: { 'content-type': 'application/json' },
                                body: JSON.stringify({ scopeKind, subjectEntityId: subjectId || null, format }),
                            })).then(() => load()), children: t('marketing_automation.v09.privacy.generate', 'Generate GDPR / PKE proof pack') })] }), _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.v09.privacy.retention', 'After erasure the module keeps only an irreversible SHA-256 suppression hash with reason legal_retention, so the person is not mailed or advertised to again.') }) }), _jsxs("div", { className: "my-3 flex gap-2", children: [_jsx(StatusBadge, { variant: "success", children: "privacy.ts" }), _jsx(StatusBadge, { variant: "success", children: "data-exit.ts" }), _jsxs(StatusBadge, { variant: "neutral", children: [data.retainedHashes, " ", t('marketing_automation.v09.privacy.hashes', 'retained hashes')] })] }), _jsx(DataTable, { title: t('marketing_automation.v09.privacy.history', 'Recent audit packs'), columns: columns, data: data.exports })] }) }));
}
