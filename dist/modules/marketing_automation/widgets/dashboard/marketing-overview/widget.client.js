"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@open-mercato/ui/primitives/select";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { createLogger } from "@open-mercato/shared/lib/logger";
import { allowedWindows, hydrateMarketingOverviewSettings } from "./config.js";
import { ensureMarketingAiUiPartsRegistered } from "../../../lib/ai/register-ui-parts.client.js";
const logger = createLogger('marketing_automation');
function isOverview(value) {
    if (!value || typeof value !== 'object')
        return false;
    const data = value;
    return typeof data.runs === 'number' && typeof data.sends === 'object' && typeof data.engagement === 'object';
}
/** A rate over nobody is not a rate of nothing — the same rule the funnel follows. */
function rate(numerator, denominator) {
    if (denominator <= 0)
        return '—';
    return `${((numerator / denominator) * 100).toFixed(1)}%`;
}
export default function MarketingOverviewWidget({ mode, settings, onSettingsChange, refreshToken, onRefreshStateChange, }) {
    const t = useT();
    React.useEffect(() => { ensureMarketingAiUiPartsRegistered(); }, []);
    const hydrated = React.useMemo(() => hydrateMarketingOverviewSettings(settings), [settings]);
    const [data, setData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const refresh = React.useCallback(async () => {
        onRefreshStateChange?.(true);
        setLoading(true);
        setError(null);
        try {
            const result = await apiCall(`/api/marketing_automation/dashboard/overview?days=${hydrated.windowDays}`);
            if (!result.ok || !isOverview(result.result)) {
                // A failed request is not an empty week: the widget says so rather than showing five zeroes.
                setError(t('marketing_automation.widgets.overview.error', 'Marketing figures could not be loaded.'));
                setData(null);
                return;
            }
            setData(result.result);
        }
        catch (err) {
            logger.error('[internal] marketing overview widget failed to load', { err });
            setError(t('marketing_automation.widgets.overview.error', 'Marketing figures could not be loaded.'));
            setData(null);
        }
        finally {
            setLoading(false);
            onRefreshStateChange?.(false);
        }
    }, [hydrated, onRefreshStateChange, t]);
    React.useEffect(() => {
        refresh().catch(() => { });
    }, [refresh, refreshToken]);
    if (mode === 'settings') {
        return (_jsxs("div", { className: "space-y-2 text-sm", children: [_jsx("label", { htmlFor: "marketing-overview-window", className: "text-xs font-semibold uppercase text-muted-foreground", children: t('marketing_automation.widgets.overview.window', 'Period') }), _jsxs(Select, { value: String(hydrated.windowDays), onValueChange: (value) => onSettingsChange?.({ ...hydrated, windowDays: Number(value) }), children: [_jsx(SelectTrigger, { id: "marketing-overview-window", className: "w-40", children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: allowedWindows().map((days) => (_jsx(SelectItem, { value: String(days), children: t('marketing_automation.widgets.overview.lastDays', 'Last {count} days').replace('{count}', String(days)) }, days))) })] })] }));
    }
    if (loading && !data) {
        return _jsx("div", { className: "flex h-24 items-center justify-center", children: _jsx(Spinner, {}) });
    }
    if (error) {
        return _jsx("div", { className: "text-sm text-status-error-text", children: error });
    }
    if (!data)
        return null;
    /**
     * Nothing has happened yet — say so, and point at the one screen that explains why.
     *
     * The widget already refuses to print five zeroes for a FAILED request, on the stated grounds that zeroes read
     * as "nothing is working". An unconfigured installation produced exactly those zeroes, on the module's
     * most-seen surface, with a link to Campaigns — the screen that cannot tell the operator what is missing
     * either. This is the dashboard, so it is where somebody first wonders.
     */
    const nothingYet = data.campaigns.total === 0 && data.runs === 0 && data.sends.sent === 0;
    if (nothingYet) {
        return (_jsxs("div", { className: "space-y-2 text-sm", children: [_jsx("div", { className: "text-muted-foreground", children: t('marketing_automation.widgets.overview.nothingYet', 'No campaigns yet. The checklist shows what this installation still needs before anything can send.') }), _jsx(Link, { className: "underline", href: "/backend/marketing/setup", children: t('marketing_automation.widgets.overview.openSetup', 'Getting started') })] }));
    }
    return (_jsxs("div", { className: "space-y-3 text-sm", children: [_jsxs("div", { className: "grid grid-cols-2 gap-3", children: [_jsxs("div", { children: [_jsx("div", { className: "text-overline text-muted-foreground", children: t('marketing_automation.widgets.overview.sent', 'Messages sent') }), _jsx("div", { className: "text-xl font-semibold tabular-nums text-foreground", children: data.sends.sent }), data.sends.suppressed > 0 || data.sends.failed > 0 ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.widgets.overview.heldBack', '{suppressed} held back · {failed} failed')
                                    .replace('{suppressed}', String(data.sends.suppressed))
                                    .replace('{failed}', String(data.sends.failed)) })) : null] }), _jsxs("div", { children: [_jsx("div", { className: "text-overline text-muted-foreground", children: t('marketing_automation.widgets.overview.engagement', 'Engagement') }), _jsx("div", { className: "text-xl font-semibold tabular-nums text-foreground", children: rate(data.engagement.clicked, data.sends.sent) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.widgets.overview.opensClicks', '{opened} opened · {clicked} clicked')
                                    .replace('{opened}', String(data.engagement.opened))
                                    .replace('{clicked}', String(data.engagement.clicked)) })] })] }), data.revenue.length > 0 ? (_jsxs("div", { children: [_jsx("div", { className: "text-overline text-muted-foreground", children: t('marketing_automation.widgets.overview.revenue', 'Attributed revenue') }), data.revenue.map((row) => (_jsxs("div", { className: "flex justify-between tabular-nums", children: [_jsxs("span", { className: "text-foreground", children: [row.revenue, row.currencyCode ? ` ${row.currencyCode}` : ''] }), _jsx("span", { className: "text-xs text-muted-foreground", children: t('marketing_automation.widgets.overview.orders', '{count} orders').replace('{count}', String(row.orders)) })] }, row.currencyCode ?? 'none')))] })) : null, _jsxs("div", { className: "flex items-center justify-between border-t border-border pt-2 text-xs text-muted-foreground", children: [_jsx("span", { children: t('marketing_automation.widgets.overview.campaigns', '{enabled} of {total} campaigns live · {runs} runs started')
                            .replace('{enabled}', String(data.campaigns.enabled))
                            .replace('{total}', String(data.campaigns.total))
                            .replace('{runs}', String(data.runs)) }), _jsx(Link, { className: "underline", href: "/backend/marketing/campaigns", children: t('marketing_automation.widgets.overview.open', 'Campaigns') })] })] }));
}
