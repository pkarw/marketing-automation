"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { ErrorMessage, LoadingMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { ListEmptyState } from "@open-mercato/ui/backend/filters/ListEmptyState";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { chooseAssignee } from "../../../lib/engine/lead-routing.js";
/**
 * Lead routing: who is carrying what.
 *
 * Names come from the staff directory, matched by user id — this module stores only ids, so a rep who changes
 * their name or address stays correct here without anything being copied into marketing configuration.
 */
export default function LeadRoutingPage() {
    const t = useT();
    const scopeVersion = useOrganizationScopeVersion();
    const [rows, setRows] = React.useState([]);
    const [staff, setStaff] = React.useState(new Map());
    const [windowDays, setWindowDays] = React.useState(7);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    /**
     * Asked of the router itself, because a tie has exactly one answer.
     *
     * "Whoever has the fewest" is not a predicate every rep at the minimum satisfies: `chooseAssignee` breaks
     * the tie on the user id, so a screen that badged each of them promised the next lead to two people and was
     * wrong about one of them. The same function decides it here as decides it when the lead arrives.
     */
    const nextUpUserId = React.useMemo(() => {
        const decision = chooseAssignee({
            pool: rows.map((row) => row.userId),
            load: Object.fromEntries(rows.map((row) => [row.userId, row.totalOwned])),
        });
        return decision.assign ? decision.userId : null;
    }, [rows]);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const [routing, people] = await Promise.all([
                apiCall('/api/marketing_automation/lead-routing'),
                apiCall('/api/staff/team-members/assignable?pageSize=100'),
            ]);
            /**
             * A non-ok response is not an empty list.
             *
             * `apiCall` resolves rather than throwing on 401/403/500, so only the `catch` below was ever reached
             * by a transport error — an expired session or a server fault fell through to an empty array and the
             * page rendered its "nothing here yet" state, which is the most reassuring possible lie.
             */
            if (!routing.ok || !Array.isArray(routing.result?.items)) {
                setRows([]);
                setLoadFailed(true);
                return;
            }
            setRows(routing.result.items);
            if (typeof routing.result?.windowDays === 'number')
                setWindowDays(routing.result.windowDays);
            const directory = new Map();
            for (const member of (people.ok && Array.isArray(people.result?.items) ? people.result.items : [])) {
                if (member.userId)
                    directory.set(member.userId, member);
            }
            setStaff(directory);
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
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(LoadingMessage, { label: t('marketing_automation.routing.loading', 'Loading lead routing…') }) }) });
    }
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: ACQUISITION_TABS }), loadFailed ? (_jsx(ErrorMessage, { label: t('marketing_automation.routing.loadFailed', 'Could not load lead routing.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.routing.retry', 'Try again') })) })) : rows.length === 0 ? (_jsx(ListEmptyState, { title: t('marketing_automation.routing.emptyTitle', 'No sales reps in the pool'), description: t('marketing_automation.routing.emptyBody', 'Pick the reps on the marketing settings screen. The "Assign to a sales rep" step then gives each new lead to whoever has the fewest.') })) : (_jsxs("div", { className: "space-y-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.routing.title', 'Lead routing'), help: {
                                title: t('marketing_automation.routing.title', 'Lead routing'),
                                body: t('marketing_automation.help.routing.page'),
                            } }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.routing.hint', 'New leads from the last {days} days. Each new lead goes to whoever currently has the fewest.')
                                .replace('{days}', String(windowDays)) }), _jsx("div", { className: "grid gap-3 sm:grid-cols-2", children: rows.map((row) => {
                                const busiest = Math.max(...rows.map((entry) => entry.totalOwned), 1);
                                const share = Math.round((row.totalOwned / busiest) * 100);
                                const nextUp = row.userId === nextUpUserId;
                                return (_jsxs("div", { className: "rounded-md border border-border bg-card p-3", children: [_jsxs("div", { className: "flex items-baseline justify-between gap-2", children: [_jsx("div", { className: "truncate text-sm font-medium text-foreground", children: staff.get(row.userId)?.displayName ?? row.userId }), nextUp ? (_jsx(Badge, { variant: "muted", className: "shrink-0 text-xs", children: t('marketing_automation.routing.nextUp', 'Next lead goes here') })) : null] }), _jsxs("div", { className: "mt-2 flex items-baseline gap-2", children: [_jsx("span", { className: "text-2xl font-semibold tabular-nums text-foreground", children: row.totalOwned }), _jsx("span", { className: "text-xs text-muted-foreground", children: t('marketing_automation.routing.ownedShort', 'leads in total') })] }), _jsx(Progress, { value: share, tone: nextUp ? 'success' : 'accent', className: "mt-2" }), _jsx("div", { className: "mt-3", children: _jsx(SectionHeader, { title: t('marketing_automation.routing.newLeads', 'New this week'), count: row.newLeads.length > 0 ? row.newLeads.length : undefined, titleClassName: "text-xs font-medium text-muted-foreground" }) }), row.newLeads.length === 0 ? (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.routing.noNew', 'Nothing new this week.') })) : (_jsx("ul", { className: "mt-1 space-y-1", children: row.newLeads.map((lead) => (_jsx("li", { className: "border-b border-border py-1 text-sm last:border-b-0", children: _jsx("a", { className: "underline", href: `/backend/marketing/customers/${lead.id}`, children: lead.displayName }) }, lead.id))) }))] }, row.userId));
                            }) })] }))] }) }));
}
