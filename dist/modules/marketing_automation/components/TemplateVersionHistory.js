'use client';
import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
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
export function TemplateVersionHistory({ templateId, kind = 'email', }) {
    const t = useT();
    const runMutation = useMarketingMutation('template-revisions', templateId);
    const [open, setOpen] = React.useState(false);
    const [items, setItems] = React.useState([]);
    const [left, setLeft] = React.useState('');
    const [right, setRight] = React.useState('');
    const [mode, setMode] = React.useState('list');
    const [changes, setChanges] = React.useState([]);
    const [restoreId, setRestoreId] = React.useState(null);
    const [updateFuture, setUpdateFuture] = React.useState(false);
    const load = React.useCallback(() => {
        void apiCall(`/api/marketing_automation/templates/${templateId}/revisions?kind=${kind}`).then((result) => {
            if (result.ok && result.result)
                setItems(result.result.items);
        });
    }, [kind, templateId]);
    React.useEffect(() => {
        if (open)
            load();
    }, [load, open]);
    const compare = async () => {
        if (!left || !right)
            return;
        const result = await apiCall(`/api/marketing_automation/templates/${templateId}/revisions/diff?left=${encodeURIComponent(left)}&right=${encodeURIComponent(right)}`);
        if (result.ok && result.result)
            setChanges(result.result.changes);
    };
    return (_jsxs(_Fragment, { children: [_jsxs(Button, { type: "button", variant: "outline", onClick: () => setOpen(true), children: [t('marketing_automation.templates.versioning.open', 'Version history'), " (", items.length || '', ")"] }), _jsx(Drawer, { open: open, onOpenChange: setOpen, children: _jsxs(DrawerContent, { children: [_jsx(DrawerHeader, { children: _jsx(DrawerTitle, { children: t('marketing_automation.templates.versioning.title', 'Template version history') }) }), _jsxs(DrawerBody, { className: "space-y-3", children: [_jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.templates.versioning.help', 'Each publish creates an immutable version. Active journeys keep the pinned version.') }), items.map((item) => (_jsxs("div", { className: "rounded-md border border-border p-3", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsxs("div", { className: "font-medium", children: ["v", item.versionNumber] }), _jsxs(Badge, { children: [item.activeRuns, " ", t('marketing_automation.templates.versioning.activeRuns', 'active runs')] })] }), _jsx("p", { className: "text-sm text-muted-foreground", children: item.changeSummary ?? t('marketing_automation.templates.versioning.saved', 'Saved') }), _jsxs("div", { className: "mt-2 flex gap-2", children: [_jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => { setLeft(item.id); setRight(items[0]?.id ?? item.id); void compare(); }, children: t('marketing_automation.templates.versioning.compare', 'Compare') }), item.id !== items[0]?.id ? (_jsx(Button, { type: "button", size: "sm", onClick: () => setRestoreId(item.id), children: t('marketing_automation.templates.versioning.restore', 'Restore as new version') })) : null] })] }, item.id))), items.length >= 2 ? (_jsxs("div", { className: "space-y-2", children: [_jsxs("div", { className: "flex gap-2", children: [_jsxs(Select, { value: left, onValueChange: setLeft, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, { placeholder: t('marketing_automation.templates.versioning.left', 'Left version') }) }), _jsx(SelectContent, { children: items.map((item) => _jsxs(SelectItem, { value: item.id, children: ["v", item.versionNumber] }, item.id)) })] }), _jsxs(Select, { value: right, onValueChange: setRight, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, { placeholder: t('marketing_automation.templates.versioning.right', 'Right version') }) }), _jsx(SelectContent, { children: items.map((item) => _jsxs(SelectItem, { value: item.id, children: ["v", item.versionNumber] }, item.id)) })] }), _jsx(Button, { type: "button", variant: "outline", onClick: () => void compare(), children: t('marketing_automation.templates.versioning.diff', 'Show diff') })] }), _jsxs(SegmentedControl, { value: mode, onValueChange: (value) => setMode(value), children: [_jsx(SegmentedControlItem, { value: "desktop", children: t('marketing_automation.templates.versioning.desktop', 'Side by side desktop') }), _jsx(SegmentedControlItem, { value: "mobile", children: t('marketing_automation.templates.versioning.mobile', 'Side by side mobile') }), _jsx(SegmentedControlItem, { value: "list", children: t('marketing_automation.templates.versioning.list', 'Change list') })] }), _jsx("ul", { className: "space-y-1 text-sm", children: changes.map((change, index) => (_jsxs("li", { children: ["[", change.kind, "] ", change.label, change.before ? ` ${change.before}` : '', change.after ? ` → ${change.after}` : ''] }, `${change.label}-${index}`))) })] })) : null] })] }) }), _jsx(Dialog, { open: Boolean(restoreId), onOpenChange: (next) => {
                    if (!next)
                        setRestoreId(null);
                }, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.templates.versioning.confirmTitle', 'Restore this version?') }) }), _jsx("p", { className: "text-sm", children: t('marketing_automation.templates.versioning.confirmBody', 'Restore creates a new immutable version. Earlier versions stay unchanged.') }), _jsx(CheckboxField, { id: "update-future-runs", label: t('marketing_automation.templates.versioning.updateFuture', 'Also update future steps of new runs'), checked: updateFuture, onCheckedChange: (value) => setUpdateFuture(value === true) }), _jsxs(DialogFooter, { children: [_jsx(Button, { type: "button", variant: "outline", onClick: () => setRestoreId(null), children: t('marketing_automation.action.cancel', 'Cancel') }), _jsx(Button, { type: "button", onClick: () => {
                                        if (!restoreId)
                                            return;
                                        void runMutation(() => apiCallOrThrow(`/api/marketing_automation/templates/${templateId}/revisions/${restoreId}/rollback`, {
                                            method: 'POST',
                                            headers: { 'content-type': 'application/json' },
                                            body: JSON.stringify({ templateKind: kind, updateFutureRuns: updateFuture }),
                                        })).then(() => { setRestoreId(null); load(); });
                                    }, children: t('marketing_automation.templates.versioning.restore', 'Restore as new version') })] })] }) })] }));
}
