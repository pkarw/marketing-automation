'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { Button } from "@open-mercato/ui/primitives/button";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
function targetOf(context) {
    const kind = typeof context?.resourceKind === 'string' ? context.resourceKind : '';
    const entityId = typeof context?.resourceId === 'string' ? context.resourceId : '';
    const entityType = kind.replace('customers.', '');
    if (!entityId || !['person', 'company', 'deal'].includes(entityType))
        return null;
    return { entityType, entityId };
}
export default function CrmEngagementWidget({ context, }) {
    const t = useT();
    const target = targetOf(context);
    const [data, setData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const load = React.useCallback(async () => {
        if (!target) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setFailed(false);
        const result = await apiCall(`/api/marketing_automation/crm/engagement?entityType=${target.entityType}&entityId=${target.entityId}`);
        if (result.ok && result.result)
            setData(result.result);
        else
            setFailed(true);
        setLoading(false);
    }, [target?.entityType, target?.entityId]);
    React.useEffect(() => { void load(); }, [load]);
    if (!target) {
        return _jsx(EmptyState, { title: t('marketing_automation.crmWidget.noPerson', 'Link a person to see marketing activity.') });
    }
    if (loading)
        return _jsx(Spinner, {});
    if (failed || !data) {
        return (_jsxs("div", { className: "space-y-2", children: [_jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.crmWidget.loadFailed', 'Could not load marketing activity.') }), _jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.runs.retry', 'Try again') })] }));
    }
    if (data.journeys.length === 0 && data.messages.length === 0) {
        return _jsx(EmptyState, { title: t('marketing_automation.crmWidget.empty', 'This contact has not been in a campaign yet.') });
    }
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs("div", { className: "flex flex-wrap gap-2", children: [data.openDeal ? (_jsx(StatusBadge, { variant: "warning", children: t('marketing_automation.crmWidget.openDeal', 'Open deal') })) : null, data.consent.map((row) => (_jsxs(StatusBadge, { variant: row.state === 'subscribed' ? 'success' : 'neutral', children: [row.channel, ": ", row.state] }, `${row.subjectEntityId}-${row.channel}`)))] }), _jsx("ul", { className: "space-y-2 text-sm", children: data.journeys.map((run) => (_jsxs("li", { children: [run.campaignName ?? run.id, " \u2014 ", run.status] }, run.id))) }), _jsx("ul", { className: "space-y-1 text-sm text-muted-foreground", children: data.messages.map((message) => (_jsxs("li", { children: [message.channel, " \u00B7 ", message.status, message.suppressionReason ? ` · ${message.suppressionReason}` : '', " \u00B7 ", message.sentAt] }, message.id))) })] }));
}
