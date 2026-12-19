"use client";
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
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
type Row = {
    salesChannelId: string;
    name: string;
    code: string | null;
    brandKitId: string | null;
    brandKitName: string | null;
    communicationChannelId: string | null;
    communicationChannelName: string | null;
};
type BrandKitOption = {
    id: string;
    name: string;
};
type SenderOption = {
    id: string;
    displayName: string;
};
export default function BrandsSettingsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('brands');
    const [rows, setRows] = React.useState<Row[]>([]);
    const [kits, setKits] = React.useState<BrandKitOption[]>([]);
    const [senders, setSenders] = React.useState<SenderOption[]>([]);
    const [editing, setEditing] = React.useState<Row | null>(null);
    const [kitId, setKitId] = React.useState('');
    const [senderId, setSenderId] = React.useState('');
    const load = React.useCallback(async () => {
        const result = await apiCall<{
            channels: Row[];
            brandKits?: BrandKitOption[];
            communicationChannels?: SenderOption[];
        }>('/api/marketing_automation/brands');
        setRows(result.result?.channels ?? []);
        setKits(result.result?.brandKits ?? []);
        setSenders(result.result?.communicationChannels ?? []);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const columns: ColumnDef<Row>[] = [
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
            cell: ({ row }) => (<RowActions items={[{
                        id: 'configure',
                        label: t('marketing_automation.brands.configure', 'Configure'),
                        onSelect: () => {
                            setEditing(row.original);
                            setKitId(row.original.brandKitId ?? kits[0]?.id ?? '');
                            setSenderId(row.original.communicationChannelId ?? senders[0]?.id ?? '');
                        },
                    }]}/>),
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
    return (<Page>
      <PageBody>
        <TooltipProvider>
          <MarketingSubNav items={SETTINGS_TABS}/>
          <SectionHeader title={t('marketing_automation.brands.settings.mapping_title', 'Brand and channel mapping')}/>
          <DataTable columns={columns} data={rows}/>
          <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open)
        setEditing(null); }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('marketing_automation.brands.configure', 'Configure')} {editing?.name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>{t('marketing_automation.brands.col.kit', 'Brand kit')}</Label>
                  <Select value={kitId} onValueChange={setKitId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {kits.map((kit) => <SelectItem key={kit.id} value={kit.id}>{kit.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t('marketing_automation.brands.col.sender', 'Sender profile')}</Label>
                  <Select value={senderId} onValueChange={setSenderId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {senders.map((sender) => <SelectItem key={sender.id} value={sender.id}>{sender.displayName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditing(null)}>{t('marketing_automation.common.cancel', 'Cancel')}</Button>
                <Button onClick={() => { void save(); }}>{t('marketing_automation.action.save', 'Save')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TooltipProvider>
      </PageBody>
    </Page>);
}
