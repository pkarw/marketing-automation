'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
export function InvoiceGuardPanel() {
    const t = useT();
    const runMutation = useMarketingMutation('invoice-guard');
    const [data, setData] = React.useState(null);
    const [saving, setSaving] = React.useState(false);
    const load = React.useCallback(async () => {
        const result = await apiCall('/api/marketing_automation/guards/invoice');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    if (!data)
        return _jsx(Spinner, {});
    if (!data.salesPresent) {
        return _jsx(EmptyState, { title: t('marketing_automation.v09.guards.invoice.salesMissing', 'The Sales module is required for Overdue Invoice Guard.') });
    }
    const save = async (patch) => {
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
    return (_jsxs("div", { className: "space-y-3 rounded-md border border-border bg-card p-4", children: [_jsxs("div", { className: "flex items-center justify-between gap-3", children: [_jsxs("div", { children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.v09.guards.invoice.title', 'Overdue Invoice Guard') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.v09.guards.invoice.help', 'Holds promotional and upsell campaigns while a customer has an unpaid invoice past its due date. Transactional, dunning and DOI mail still go out.') })] }), _jsx(Switch, { checked: data.policy.enabled, onCheckedChange: (enabled) => void save({ enabled }) })] }), _jsxs("div", { className: "flex flex-wrap items-center gap-2 text-sm", children: [_jsx(StatusBadge, { variant: data.stale ? 'warning' : 'success', children: data.lastSweptAt
                            ? t('marketing_automation.v09.guards.invoice.lastSweep', 'Last invoice check') + `: ${formatDateTime(data.lastSweptAt) ?? data.lastSweptAt}`
                            : t('marketing_automation.v09.guards.invoice.neverSwept', 'No invoice sweep yet') }), _jsxs("span", { children: [t('marketing_automation.v09.guards.invoice.activeCustomers', 'Customers on hold'), ": ", data.activeCustomers] }), _jsx(Button, { type: "button", variant: "outline", size: "sm", disabled: saving, onClick: () => void runMutation(async () => {
                            await apiCallOrThrow('/api/marketing_automation/guards/invoice/sweep', { method: 'POST' });
                            await load();
                        }), children: t('marketing_automation.v09.guards.invoice.sweepNow', 'Check now') })] }), data.stale ? (_jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.v09.guards.invoice.stale', 'The invoice sweep has not run in the last hour. Open Diagnostics if this continues.') }) })) : null, data.skippedUnlinkedInvoices > 0 ? (_jsxs("p", { className: "text-xs text-muted-foreground", children: [t('marketing_automation.v09.guards.invoice.unlinked', 'Invoices without a linked order skipped'), ": ", data.skippedUnlinkedInvoices] })) : null, _jsxs("div", { className: "grid gap-3 md:grid-cols-2", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v09.guards.invoice.graceDays', 'Days after the due date') }), _jsx(Input, { type: "number", min: 0, max: 90, value: data.policy.graceDays, onChange: (event) => setData({ ...data, policy: { ...data.policy, graceDays: Number(event.target.value) } }), onBlur: () => void save({ graceDays: data.policy.graceDays }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v09.guards.invoice.minAmount', 'Minimum outstanding amount') }), _jsx(Input, { type: "number", min: 0, value: data.policy.minAmount, onChange: (event) => setData({ ...data, policy: { ...data.policy, minAmount: Number(event.target.value) } }), onBlur: () => void save({ minAmount: data.policy.minAmount }) })] })] }), _jsxs(RadioGroup, { value: data.policy.entityScope, onValueChange: (entityScope) => void save({ entityScope: entityScope }), children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "company_and_contacts" }), t('marketing_automation.v09.guards.invoice.companyScope', 'Whole B2B company and linked people')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "person_only" }), t('marketing_automation.v09.guards.invoice.personScope', 'Only the person on the order')] })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v09.guards.invoice.action', 'Default promotional behaviour') }), _jsxs(Select, { value: data.policy.action, onValueChange: (action) => void save({ action: action }), children: [_jsx(SelectTrigger, { className: "w-80", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "pause_until_paid", children: t('marketing_automation.v09.guards.invoice.pause', 'Pause until the invoice is paid') }), _jsx(SelectItem, { value: "skip_step", children: t('marketing_automation.v09.guards.invoice.skip', 'Skip the promotional step') }), _jsx(SelectItem, { value: "exit_journey", children: t('marketing_automation.v09.guards.invoice.exit', 'Exit the journey immediately') })] })] })] })] }));
}
