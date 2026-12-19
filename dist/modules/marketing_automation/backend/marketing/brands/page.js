"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { RowActions } from "@open-mercato/ui/backend/RowActions";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { TooltipProvider } from "@open-mercato/ui/primitives/tooltip";
import { Button } from "@open-mercato/ui/primitives/button";
import { Label } from "@open-mercato/ui/primitives/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, } from "@open-mercato/ui/primitives/dialog";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
export default function BrandsSettingsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('brands');
    const [rows, setRows] = React.useState([]);
    const [kits, setKits] = React.useState([]);
    const [senders, setSenders] = React.useState([]);
    const [editing, setEditing] = React.useState(null);
    const [kitId, setKitId] = React.useState('');
    const [senderId, setSenderId] = React.useState('');
    const load = React.useCallback(async () => {
        const result = await apiCall('/api/marketing_automation/brands');
        setRows(result.result?.channels ?? []);
        setKits(result.result?.brandKits ?? []);
        setSenders(result.result?.communicationChannels ?? []);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const columns = [
        { accessorKey: 'name', header: t('marketing_automation.brands.col.channel', 'Sales channel') },
        { accessorKey: 'code', header: t('marketing_automation.brands.col.code', 'Code') },
        {
            accessorKey: 'brandKitName',
            header: t('marketing_automation.brands.col.kit', 'Brand kit'),
            cell: ({ row }) => row.original.brandKitName ?? t('marketing_automation.brands.unassignedKit', 'Default brand kit'),
        },
        { accessorKey: 'communicationChannelName', header: t('marketing_automation.brands.col.sender', 'Sender profile') },
        {
            id: 'actions',
            header: t('marketing_automation.brands.col.actions', 'Actions'),
            cell: ({ row }) => (_jsx(RowActions, { items: [{
                        id: 'configure',
                        label: t('marketing_automation.brands.configure', 'Configure'),
                        onSelect: () => {
                            setEditing(row.original);
                            setKitId(row.original.brandKitId ?? kits[0]?.id ?? '');
                            setSenderId(row.original.communicationChannelId ?? senders[0]?.id ?? '');
                        },
                    }] })),
        },
    ];
    const save = async () => {
        if (!editing)
            return;
        await runMutation(() => apiCall('/api/marketing_automation/brands', {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                salesChannelId: editing.salesChannelId,
                brandKitId: kitId || undefined,
                communicationChannelId: senderId || null,
            }),
        }));
        setEditing(null);
        void load();
    };
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsxs(TooltipProvider, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx(SectionHeader, { title: t('marketing_automation.brands.settings.mapping_title', 'Brand and channel mapping') }), _jsx(DataTable, { columns: columns, data: rows }), _jsx(Dialog, { open: Boolean(editing), onOpenChange: (open) => {
                            if (!open)
                                setEditing(null);
                        }, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsxs(DialogTitle, { children: [t('marketing_automation.brands.configure', 'Configure'), " ", editing?.name] }) }), _jsxs("div", { className: "space-y-3", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.brands.col.kit', 'Brand kit') }), _jsxs(Select, { value: kitId, onValueChange: setKitId, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: kits.map((kit) => _jsx(SelectItem, { value: kit.id, children: kit.name }, kit.id)) })] })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.brands.col.sender', 'Sender profile') }), _jsxs(Select, { value: senderId, onValueChange: setSenderId, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: senders.map((sender) => _jsx(SelectItem, { value: sender.id, children: sender.displayName }, sender.id)) })] })] })] }), _jsxs(DialogFooter, { children: [_jsx(Button, { variant: "outline", onClick: () => setEditing(null), children: t('marketing_automation.common.cancel', 'Cancel') }), _jsx(Button, { onClick: () => { void save(); }, children: t('marketing_automation.action.save', 'Save') })] })] }) })] }) }) }));
}
