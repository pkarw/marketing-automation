"use client";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { RowActions } from "@open-mercato/ui/backend/RowActions";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { TooltipProvider } from "@open-mercato/ui/primitives/tooltip";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
type Row = {
    salesChannelId: string;
    name: string;
    code: string | null;
    brandKitId: string | null;
    communicationChannelName: string | null;
};
export default function BrandsSettingsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('brands');
    const [rows, setRows] = React.useState<Row[]>([]);
    React.useEffect(() => {
        void apiCall<{
            channels: Row[];
        }>('/api/marketing_automation/brands').then((result) => {
            setRows(result.result?.channels ?? []);
        });
    }, []);
    const columns: ColumnDef<Row>[] = [
        { accessorKey: 'name', header: t('marketing_automation.brands.col.channel', 'Sales channel') },
        { accessorKey: 'code', header: t('marketing_automation.brands.col.code', 'Code') },
        { accessorKey: 'brandKitId', header: t('marketing_automation.brands.col.kit', 'Brand kit') },
        { accessorKey: 'communicationChannelName', header: t('marketing_automation.brands.col.sender', 'Sender profile') },
        {
            id: 'actions',
            header: t('marketing_automation.brands.col.actions', 'Actions'),
            cell: ({ row }) => (<RowActions items={[{
                        id: 'configure',
                        label: t('marketing_automation.brands.configure', 'Configure'),
                        onSelect: () => {
                            void runMutation(() => apiCall('/api/marketing_automation/brands', {
                                method: 'PUT',
                                headers: { 'content-type': 'application/json' },
                                body: JSON.stringify({ salesChannelId: row.original.salesChannelId }),
                            }));
                        },
                    }]}/>),
        },
    ];
    return (<Page>
      <PageBody>
        <TooltipProvider>
          <MarketingSubNav items={SETTINGS_TABS}/>
          <SectionHeader title={t('marketing_automation.brands.settings.mapping_title', 'Brand and channel mapping')}/>
          <DataTable columns={columns} data={rows}/>
        </TooltipProvider>
      </PageBody>
    </Page>);
}
