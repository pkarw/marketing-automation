'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle } from "@open-mercato/ui/primitives/drawer";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
type Revision = {
    id: string;
    versionNumber: number;
    changeSummary: string | null;
    createdAt: string;
    activeRuns: number;
    restoredFromVersion: number | null;
};
export function TemplateVersionHistory({ templateId, kind = 'email', }: {
    templateId: string;
    kind?: 'email' | 'form';
}) {
    const t = useT();
    const runMutation = useMarketingMutation('template-revisions', templateId);
    const [open, setOpen] = React.useState(false);
    const [items, setItems] = React.useState<Revision[]>([]);
    const [left, setLeft] = React.useState('');
    const [right, setRight] = React.useState('');
    const [mode, setMode] = React.useState<'desktop' | 'mobile' | 'list'>('list');
    const [changes, setChanges] = React.useState<Array<{
        kind: string;
        label: string;
        before?: string;
        after?: string;
    }>>([]);
    const [restoreId, setRestoreId] = React.useState<string | null>(null);
    const [updateFuture, setUpdateFuture] = React.useState(false);
    const load = React.useCallback(() => {
        void apiCall<{
            items: Revision[];
        }>(`/api/marketing_automation/templates/${templateId}/revisions?kind=${kind}`).then((result) => {
            if (result.ok && result.result)
                setItems(result.result.items);
        });
    }, [kind, templateId]);
    React.useEffect(() => { if (open)
        load(); }, [load, open]);
    const compare = async () => {
        if (!left || !right)
            return;
        const result = await apiCall<{
            changes: Array<{
                kind: string;
                label: string;
                before?: string;
                after?: string;
            }>;
        }>(`/api/marketing_automation/templates/${templateId}/revisions/diff?left=${encodeURIComponent(left)}&right=${encodeURIComponent(right)}`);
        if (result.ok && result.result)
            setChanges(result.result.changes);
    };
    return (<>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        {t('marketing_automation.templates.versioning.open', 'Version history')} ({items.length || ''})
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t('marketing_automation.templates.versioning.title', 'Template version history')}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody className="space-y-3">
            <p className="text-sm text-muted-foreground">{t('marketing_automation.templates.versioning.help', 'Each publish creates an immutable version. Active journeys keep the pinned version.')}</p>
            {items.map((item) => (<div key={item.id} className="rounded-md border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium">v{item.versionNumber}</div>
                  <Badge>{item.activeRuns} {t('marketing_automation.templates.versioning.activeRuns', 'active runs')}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{item.changeSummary ?? t('marketing_automation.templates.versioning.saved', 'Saved')}</p>
                <div className="mt-2 flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => { setLeft(item.id); setRight(items[0]?.id ?? item.id); void compare(); }}>
                    {t('marketing_automation.templates.versioning.compare', 'Compare')}
                  </Button>
                  {item.id !== items[0]?.id ? (<Button type="button" size="sm" onClick={() => setRestoreId(item.id)}>
                      {t('marketing_automation.templates.versioning.restore', 'Restore as new version')}
                    </Button>) : null}
                </div>
              </div>))}
            {items.length >= 2 ? (<div className="space-y-2">
                <div className="flex gap-2">
                  <Select value={left} onValueChange={setLeft}>
                    <SelectTrigger><SelectValue placeholder={t('marketing_automation.templates.versioning.left', 'Left version')}/></SelectTrigger>
                    <SelectContent>{items.map((item) => <SelectItem key={item.id} value={item.id}>v{item.versionNumber}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select value={right} onValueChange={setRight}>
                    <SelectTrigger><SelectValue placeholder={t('marketing_automation.templates.versioning.right', 'Right version')}/></SelectTrigger>
                    <SelectContent>{items.map((item) => <SelectItem key={item.id} value={item.id}>v{item.versionNumber}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button type="button" variant="outline" onClick={() => void compare()}>{t('marketing_automation.templates.versioning.diff', 'Show diff')}</Button>
                </div>
                <SegmentedControl value={mode} onValueChange={(value) => setMode(value as typeof mode)}>
                  <SegmentedControlItem value="desktop">{t('marketing_automation.templates.versioning.desktop', 'Side by side desktop')}</SegmentedControlItem>
                  <SegmentedControlItem value="mobile">{t('marketing_automation.templates.versioning.mobile', 'Side by side mobile')}</SegmentedControlItem>
                  <SegmentedControlItem value="list">{t('marketing_automation.templates.versioning.list', 'Change list')}</SegmentedControlItem>
                </SegmentedControl>
                <ul className="space-y-1 text-sm">
                  {changes.map((change, index) => (<li key={`${change.label}-${index}`}>[{change.kind}] {change.label}{change.before ? ` ${change.before}` : ''}{change.after ? ` → ${change.after}` : ''}</li>))}
                </ul>
              </div>) : null}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
      <Dialog open={Boolean(restoreId)} onOpenChange={(next) => { if (!next)
        setRestoreId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('marketing_automation.templates.versioning.confirmTitle', 'Restore this version?')}</DialogTitle>
          </DialogHeader>
          <p className="text-sm">{t('marketing_automation.templates.versioning.confirmBody', 'Restore creates a new immutable version. Earlier versions stay unchanged.')}</p>
          <CheckboxField id="update-future-runs" label={t('marketing_automation.templates.versioning.updateFuture', 'Also update future steps of new runs')} checked={updateFuture} onCheckedChange={(value) => setUpdateFuture(value === true)}/>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRestoreId(null)}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
            <Button type="button" onClick={() => {
            if (!restoreId)
                return;
            void runMutation(() => apiCallOrThrow(`/api/marketing_automation/templates/${templateId}/revisions/${restoreId}/rollback`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ templateKind: kind, updateFutureRuns: updateFuture }),
            })).then(() => { setRestoreId(null); load(); });
        }}>{t('marketing_automation.templates.versioning.restore', 'Restore as new version')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>);
}
