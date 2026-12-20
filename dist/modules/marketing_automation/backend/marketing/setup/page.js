"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { ErrorMessage, LoadingMessage } from "@open-mercato/ui/backend/detail";
import { Alert } from "@open-mercato/ui/primitives/alert";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Button } from "@open-mercato/ui/primitives/button";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { GuidedToursCard } from "../../../components/GuidedToursCard.js";
import { TourTriggerButton } from "../../../components/TourTriggerButton.js";
/**
 * The first-run checklist.
 *
 * Answered from live state, never from a "setup completed" flag: an installation whose email channel was
 * deleted last week is not set up, whatever somebody once clicked. That also makes this screen useful long
 * after the first run, as the answer to "why did nothing send".
 */
export default function MarketingSetupPage() {
    const t = useT();
    const scopeVersion = useOrganizationScopeVersion();
    const [readiness, setReadiness] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const result = await apiCall('/api/marketing_automation/readiness');
            if (result.ok && result.result)
                setReadiness(result.result);
            else
                setLoadFailed(true);
        }
        catch {
            setLoadFailed(true);
        }
        finally {
            setLoading(false);
        }
    }, []);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    if (loading) {
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(LoadingMessage, { label: t('marketing_automation.setup.loading', 'Checking your setup…') }) }) });
    }
    const checks = readiness?.checks ?? [];
    // The one `recommended` check whose absence stops a whole category of campaign rather than merely leaving a
    // gap, which is why the badge above singles it out.
    const schedulesMissing = checks.some((check) => check.id === 'schedules' && !check.done);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsxs("div", { className: "mb-3 flex justify-end gap-2", children: [_jsx(TourTriggerButton, { tourId: "marketing_automation.channel-setup" }), _jsx("a", { className: "text-sm underline", href: "/backend/marketing/readiness", children: t('marketing_automation.readiness.nav', 'Production readiness') })] }), _jsx(GuidedToursCard, {}), _jsxs("div", { className: "mb-4 rounded-lg border p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.playbooks.setupCard', 'Start in 60 seconds: Playbook gallery') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.playbooks.setupCardBody', 'Install an industry pack as safe drafts, then review and enable it yourself.') }), _jsx("a", { className: "text-sm underline", href: "/backend/marketing/playbooks", children: t('marketing_automation.playbooks.nav', 'Playbook gallery') })] }), _jsxs("div", { className: "mb-4 rounded-lg border p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.v08.growth.setupCard', 'AI Growth Briefings') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.v08.growth.setupCardBody', 'Open detected revenue, deliverability, RFM and stock signals.') }), _jsx("a", { className: "text-sm underline", href: "/backend/marketing/growth-briefings", children: t('marketing_automation.v08.growth.openInbox', 'Open inbox') })] }), loadFailed ? (_jsx("div", { className: "mb-3", children: _jsx(ErrorMessage, { label: t('marketing_automation.setup.loadFailed', 'Could not check your setup.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.runs.retry', 'Try again') })) }) })) : null, _jsx("div", { className: "mb-4", children: _jsx(StatusBadge, { variant: readiness?.ready ? (schedulesMissing ? 'warning' : 'success') : 'warning', children: readiness?.ready
                            ? schedulesMissing
                                ? t('marketing_automation.setup.readyEventsOnly', 'Ready to send event-triggered campaigns — scheduled ones cannot run')
                                : t('marketing_automation.setup.ready', 'Ready to send')
                            : t('marketing_automation.setup.notReady', 'Nothing will be delivered yet') }) }), (() => {
                    const waiting = (readiness?.queues ?? []).filter((queue) => (queue.ready ?? 0) > 0);
                    if (waiting.length === 0)
                        return null;
                    const total = waiting.reduce((sum, queue) => sum + (queue.ready ?? 0), 0);
                    const working = waiting.reduce((sum, queue) => sum + (queue.active ?? 0), 0);
                    return (_jsxs(Alert, { status: "information", style: "light", className: "mb-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.setup.queued.title', '{count} background jobs are waiting')
                                    .replace('{count}', String(total)) }), _jsx("div", { className: "mt-1 text-xs", children: working > 0
                                    ? t('marketing_automation.setup.queued.working', '{count} are being processed right now.')
                                        .replace('{count}', String(working))
                                    : t('marketing_automation.setup.queued.idle', 'None are being processed at this instant. If this number does not fall, check that a queue worker is running.') })] }));
                })(), (readiness?.unavailable ?? []).length > 0 ? (_jsxs("div", { className: "space-y-2", children: [_jsx(SectionHeader, { title: t('marketing_automation.setup.unavailableTitle', 'Not available here') }), _jsx("ul", { className: "space-y-2", children: (readiness?.unavailable ?? []).map((entry) => (_jsxs("li", { className: "flex items-start gap-2 border-b border-border py-2 text-sm", children: [_jsx(StatusBadge, { variant: "neutral", children: t('marketing_automation.setup.notInstalled', 'Not installed') }), _jsx("span", { className: "text-muted-foreground", children: t(entry.reasonKey, entry.module) })] }, entry.module))) })] })) : null, _jsxs("div", { className: "space-y-2", children: [_jsx(SectionHeader, { title: t('marketing_automation.setup.title', 'Getting started'), 
                            // Only while something is outstanding. A bare `0` beside the title read as a count of checks
                            // rather than a count of what is left, so a fully set up installation looked like it had none.
                            count: readiness?.remaining ? readiness.remaining : undefined, help: {
                                title: t('marketing_automation.setup.title', 'Getting started'),
                                body: t('marketing_automation.help.setup.gettingStarted'),
                            } }), _jsx("ul", { className: "space-y-2", children: checks.map((check) => (_jsxs("li", { className: "flex items-start justify-between gap-3 border-b border-border py-2", children: [_jsxs("div", { className: "space-y-1", children: [_jsxs("div", { className: "flex items-center gap-2 text-sm", children: [_jsx(StatusBadge, { variant: check.done ? 'success' : check.severity === 'blocking' ? 'error' : 'neutral', children: check.done
                                                            ? t('marketing_automation.setup.done', 'Done')
                                                            : check.severity === 'blocking'
                                                                ? t('marketing_automation.setup.required', 'Required')
                                                                : t('marketing_automation.setup.optional', 'Recommended') }), _jsx("span", { className: "font-medium text-foreground", children: t(`marketing_automation.setup.check.${check.id}.title`, check.id) })] }), !check.done ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t(`marketing_automation.setup.check.${check.id}.body`, '') })) : null] }), !check.done && check.href ? (_jsx(Button, { variant: "outline", size: "sm", asChild: true, children: _jsx("a", { href: check.href, children: t('marketing_automation.setup.open', 'Open') }) })) : null] }, check.id))) }), _jsx(Button, { variant: "outline", onClick: () => void load(), children: t('marketing_automation.setup.recheck', 'Check again') })] })] }) }));
}
