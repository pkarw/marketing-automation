'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { useParams } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { KpiCard } from "@open-mercato/ui/backend/charts";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export default function BroadcastResultsPage() {
    const t = useT();
    const params = useParams();
    const id = params?.id;
    const [tracking, setTracking] = React.useState(null);
    const [campaign, setCampaign] = React.useState(null);
    React.useEffect(() => {
        if (!id)
            return;
        void Promise.all([
            apiCall(`/api/marketing_automation/campaigns/${id}/tracking`),
            apiCall(`/api/marketing_automation/campaigns/${id}`),
        ]).then(([metrics, record]) => {
            if (metrics.ok)
                setTracking(metrics.result ?? null);
            if (record.ok)
                setCampaign(record.result ?? null);
        });
    }, [id]);
    if (!tracking || !campaign)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    const sent = tracking.sends?.sent ?? 0;
    const opened = tracking.uniqueRecipients?.opened ?? 0;
    const clicked = tracking.uniqueRecipients?.clicked ?? 0;
    const ab = campaign.broadcastConfig?.abTest;
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx("h1", { className: "mb-3 text-lg font-medium text-foreground", children: campaign.name }), _jsxs("div", { className: "grid gap-3 md:grid-cols-4", children: [_jsx(KpiCard, { title: t('marketing_automation.results.kpi.sent', 'Sent'), value: sent }), _jsx(KpiCard, { title: t('marketing_automation.broadcast.column.openRate', 'Open rate'), value: sent > 0 ? (opened / sent) * 100 : 0, formatValue: (value) => `${value.toFixed(1)}%` }), _jsx(KpiCard, { title: t('marketing_automation.broadcast.column.ctr', 'CTR'), value: sent > 0 ? (clicked / sent) * 100 : 0, formatValue: (value) => `${value.toFixed(1)}%` }), _jsx(KpiCard, { title: t('marketing_automation.results.stoppedEarly', 'Stopped early'), value: tracking.stoppedEarly ?? 0 })] }), ab?.enabled ? (_jsxs("div", { className: "mt-4 space-y-2", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t('marketing_automation.broadcast.abCompare', 'A/B variants') }), (ab.variants ?? []).map((variant) => (_jsxs("div", { className: "flex items-center gap-2 rounded-md border border-border p-3 text-sm", children: [_jsx("span", { className: "font-medium text-foreground", children: variant.label }), _jsx("span", { className: "text-muted-foreground", children: variant.subject }), ab.winnerVariantId === variant.id ? _jsx(StatusBadge, { variant: "success", children: t('marketing_automation.broadcast.winner', 'Winner') }) : null] }, variant.id))), _jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.broadcast.delivery', 'Delivery uses the sent count above. Variant rates appear once a winner is recorded.') })] })) : null] }) }));
}
