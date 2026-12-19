"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { RowActions } from "@open-mercato/ui/backend/RowActions";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { TooltipProvider } from "@open-mercato/ui/primitives/tooltip";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
export default function BrandsSettingsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('brands');
    const [rows, setRows] = React.useState([]);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/brands').then((result) => {
            setRows(result.result?.channels ?? []);
        });
    }, []);
    const columns = [
        { accessorKey: 'name', header: t('marketing_automation.brands.col.channel', 'Sales channel') },
        { accessorKey: 'code', header: t('marketing_automation.brands.col.code', 'Code') },
        { accessorKey: 'brandKitId', header: t('marketing_automation.brands.col.kit', 'Brand kit') },
        { accessorKey: 'communicationChannelName', header: t('marketing_automation.brands.col.sender', 'Sender profile') },
        {
            id: 'actions',
            header: t('marketing_automation.brands.col.actions', 'Actions'),
            cell: ({ row }) => (_jsx(RowActions, { items: [{
                        id: 'configure',
                        label: t('marketing_automation.brands.configure', 'Configure'),
                        onSelect: () => {
                            void runMutation(() => apiCall('/api/marketing_automation/brands', {
                                method: 'PUT',
                                headers: { 'content-type': 'application/json' },
                                body: JSON.stringify({ salesChannelId: row.original.salesChannelId }),
                            }));
                        },
                    }] })),
        },
    ];
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsxs(TooltipProvider, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx(SectionHeader, { title: t('marketing_automation.brands.settings.mapping_title', 'Brand and channel mapping') }), _jsx(DataTable, { columns: columns, data: rows })] }) }) }));
}
