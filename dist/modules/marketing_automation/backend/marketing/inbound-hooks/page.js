"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ListEmptyState } from "@open-mercato/ui/backend/filters/ListEmptyState";
import { RowActions } from "@open-mercato/ui/backend/RowActions";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { ContextHelp } from "@open-mercato/ui/backend/ContextHelp";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { extractOptimisticLockConflict } from "@open-mercato/ui/backend/utils/optimisticLock";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation, useLockedMarketingMutation } from "../../../components/useMarketingMutation.js";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { formatDateTime } from "@open-mercato/shared/lib/time";
const LIST_LIMIT = 100;
const HOOKS_PATH = '/api/marketing_automation/inbound-hooks';
/**
 * Inbound hooks: the URLs other systems post to.
 *
 * This screen is also where an integrator debugs, on purpose: the endpoint answers the same thing to every
 * caller so a leaked URL cannot be used to probe which addresses exist, which means the only place the
 * outcome of the last post is visible is behind a login — here.
 */
export default function InboundHooksPage() {
    const t = useT();
    const runMutation = useMarketingMutation('inbound_hooks');
    const runLockedMutation = useLockedMarketingMutation('inbound_hooks');
    const scopeVersion = useOrganizationScopeVersion();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const [rows, setRows] = React.useState([]);
    const [truncated, setTruncated] = React.useState(false);
    const [campaigns, setCampaigns] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const [draft, setDraft] = React.useState({ campaignId: '', name: '' });
    const [creating, setCreating] = React.useState(false);
    // Off until the list says otherwise: a control briefly offered and then withdrawn is worse than one that appears.
    const [canManage, setCanManage] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const [hooks, campaignList] = await Promise.all([
                apiCall(`${HOOKS_PATH}?pageSize=100`),
                apiCall('/api/marketing_automation/campaigns?pageSize=100'),
            ]);
            /**
             * A non-ok response is not an empty list.
             *
             * `apiCall` resolves rather than throwing on 401/403/500, so only the `catch` below was ever reached
             * by a transport error — an expired session or a server fault fell through to an empty array and the
             * page rendered its "nothing here yet" state, which is the most reassuring possible lie.
             */
            if (!hooks.ok || !Array.isArray(hooks.result?.items)) {
                setRows([]);
                setTruncated(false);
                setLoadFailed(true);
                return;
            }
            setRows(hooks.result.items);
            setTruncated(hooks.result.items.length >= LIST_LIMIT);
            setCanManage(hooks.result?.canManage === true);
            setCampaigns((campaignList.ok && Array.isArray(campaignList.result?.items) ? campaignList.result.items : [])
                .flatMap((item) => (typeof item.id === 'string' && typeof item.name === 'string' ? [{ id: item.id, name: item.name }] : [])));
        }
        catch {
            setTruncated(false);
            setLoadFailed(true);
        }
        finally {
            setLoading(false);
        }
    }, []);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    const create = async () => {
        setCreating(true);
        try {
            await runMutation(() => apiCallOrThrow(HOOKS_PATH, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(draft),
            }));
            setDraft({ campaignId: '', name: '' });
            await load();
        }
        catch {
            flash(t('marketing_automation.hooks.createFailed', 'Could not create the hook.'), 'error');
        }
        finally {
            setCreating(false);
        }
    };
    const setRevoked = async (row, revoked) => {
        if (revoked) {
            const confirmed = await confirm({
                text: t('marketing_automation.hooks.confirmRevoke', 'Revoke this hook? Anything still posting to its URL will stop working immediately.'),
                variant: 'destructive',
            });
            if (!confirmed)
                return;
        }
        try {
            await runLockedMutation({ optimisticLockUpdatedAt: row.updatedAt }, () => apiCallOrThrow(`${HOOKS_PATH}/${row.id}`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ updatedAt: row.updatedAt, revoked }),
            }));
            await load();
        }
        catch (error) {
            if (!extractOptimisticLockConflict(error)) {
                flash(t('marketing_automation.hooks.saveFailed', 'Could not update the hook.'), 'error');
            }
            else {
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
            }
        }
    };
    /**
     * The exact call, with this hook's own URL already in it.
     *
     * The page described the contract in a sentence and left the reader to assemble the request — and the one
     * thing they cannot assemble is the URL, which is shown once and never recoverable. Two identifying fields
     * are offered because either works and neither is required: a `customerId` the sender already holds is
     * exact, an `email` is what a form actually collects.
     */
    const buildCurl = (url) => [
        `curl -X POST '${url}' \\`,
        `  -H 'Content-Type: application/json' \\`,
        `  -d '{`,
        `    "email": "customer@example.com",`,
        `    "plan": "pro",`,
        `    "source": "webinar-form"`,
        `  }'`,
    ].join('\n');
    const copyCurl = async (url) => {
        try {
            await navigator.clipboard.writeText(buildCurl(url));
            flash(t('marketing_automation.hooks.curlCopied', 'Command copied.'), 'success');
        }
        catch {
            flash(t('marketing_automation.hooks.copyFailed', 'Could not copy — select the URL and copy it manually.'), 'error');
        }
    };
    const copyUrl = async (url) => {
        try {
            await navigator.clipboard.writeText(url);
            flash(t('marketing_automation.hooks.copied', 'URL copied.'), 'success');
        }
        catch {
            flash(t('marketing_automation.hooks.copyFailed', 'Could not copy — select the URL and copy it manually.'), 'error');
        }
    };
    const columns = React.useMemo(() => [
        { accessorKey: 'name', header: t('marketing_automation.hooks.columns.name', 'Name') },
        {
            accessorKey: 'campaignName',
            header: t('marketing_automation.hooks.columns.campaign', 'Campaign'),
            cell: ({ row }) => (_jsx("a", { className: "underline", href: `/backend/marketing/campaigns/${row.original.campaignId}`, children: row.original.campaignName ?? row.original.campaignId })),
        },
        {
            id: 'state',
            header: t('marketing_automation.hooks.columns.state', 'State'),
            cell: ({ row }) => (_jsx(StatusBadge, { variant: row.original.revokedAt ? 'error' : 'success', children: row.original.revokedAt
                    ? t('marketing_automation.hooks.revoked', 'Revoked')
                    : t('marketing_automation.hooks.live', 'Live') })),
        },
        {
            id: 'activity',
            header: t('marketing_automation.hooks.columns.activity', 'Activity'),
            meta: { truncate: true, maxWidth: '260px' },
            cell: ({ row }) => (_jsxs("span", { className: "text-xs text-muted-foreground", children: [row.original.receivedCount === 0
                        ? t('marketing_automation.hooks.neverUsed', 'Never used')
                        : `${row.original.receivedCount} — ${row.original.lastReceivedAt ? formatDateTime(row.original.lastReceivedAt) : ''}`, row.original.lastOutcome ? ` — ${row.original.lastOutcome}` : ''] })),
        },
        {
            id: 'urlNote',
            header: '',
            /**
             * The two EXPLANATIONS stay as text, outside the actions menu.
             *
             * "URL hidden — needs campaign management rights" and "No signing secret configured" are not actions.
             * They used to share a flex cell with the kebab, which pushed Revoke out of the clickable column on a
             * narrow table. The menu lives in DataTable's own `rowActions` cell instead.
             */
            cell: ({ row }) => row.original.url ? null : (_jsx("span", { className: "text-xs text-muted-foreground", children: row.original.hasUrl
                    ? t('marketing_automation.hooks.urlHidden', 'URL hidden — needs campaign management rights')
                    : t('marketing_automation.hooks.noSecret', 'No signing secret configured') })),
        },
    ], [t]);
    const rowActions = (row) => {
        const actions = [];
        if (row.url) {
            actions.push({
                id: 'copy',
                label: t('marketing_automation.hooks.copyUrl', 'Copy URL'),
                onSelect: () => { void copyUrl(row.url); },
            });
            actions.push({
                id: 'requests',
                label: t('marketing_automation.hooks.showRequests', 'Show what arrived'),
                onSelect: () => { window.location.href = `/backend/marketing/inbound-requests?hookId=${row.id}`; },
            });
            actions.push({
                id: 'copy-curl',
                label: t('marketing_automation.hooks.copyCurl', 'Copy curl command'),
                onSelect: () => { void copyCurl(row.url); },
            });
        }
        if (canManage) {
            actions.push({
                id: 'revoke',
                label: row.revokedAt
                    ? t('marketing_automation.hooks.restore', 'Restore')
                    : t('marketing_automation.hooks.revoke', 'Revoke'),
                // Revoking stops every caller posting to that URL immediately; restoring does not.
                destructive: !row.revokedAt,
                onSelect: () => { void setRevoked(row, !row.revokedAt); },
            });
        }
        if (actions.length === 0)
            return null;
        return _jsx(RowActions, { items: actions });
    };
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: ACQUISITION_TABS }), _jsx("p", { className: "mb-3 text-sm", children: _jsx("a", { className: "text-primary underline", href: "/backend/marketing/channels", children: t('marketing_automation.v10.inboundShortcut', 'Open the n8n, Make and Zapier generator') }) }), ConfirmDialogElement, loadFailed ? (_jsx("div", { className: "mb-3", children: _jsx(ErrorMessage, { label: t('marketing_automation.hooks.loadFailed', 'Could not load the hooks.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.hooks.retry', 'Try again') })) }) })) : null, canManage ? (_jsxs("div", { className: "mb-6 space-y-2", children: [_jsx(SectionHeader, { title: t('marketing_automation.hooks.new', 'New hook'), help: {
                                title: t('marketing_automation.hooks.title', 'Inbound hooks'),
                                body: t('marketing_automation.help.hooks.editor'),
                            } }), _jsxs("div", { className: "flex flex-wrap items-end gap-2", children: [_jsxs("div", { className: "w-64 space-y-1", children: [_jsx(Label, { htmlFor: "hook-campaign", children: t('marketing_automation.hooks.columns.campaign', 'Campaign') }), _jsxs(Select, { value: draft.campaignId || undefined, onValueChange: (value) => setDraft({ ...draft, campaignId: value }), children: [_jsx(SelectTrigger, { id: "hook-campaign", className: "w-full", children: _jsx(SelectValue, { placeholder: t('marketing_automation.hooks.pickCampaign', 'Pick a campaign') }) }), _jsx(SelectContent, { children: campaigns.map((campaign) => (_jsx(SelectItem, { value: campaign.id, children: campaign.name }, campaign.id))) })] })] }), _jsxs("div", { className: "w-64 space-y-1", children: [_jsx(Label, { htmlFor: "hook-name", children: t('marketing_automation.hooks.columns.name', 'Name') }), _jsx(Input, { id: "hook-name", value: draft.name, placeholder: t('marketing_automation.hooks.namePlaceholder', 'Warehouse system'), onChange: (event) => setDraft({ ...draft, name: event.target.value }) })] }), _jsx(Button, { disabled: creating || !draft.campaignId || !draft.name.trim(), onClick: () => void create(), children: creating ? _jsx(Spinner, {}) : t('marketing_automation.hooks.create', 'Create hook') })] }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.hooks.hint', 'POST JSON with customerId or email to the hook URL. Every other field is available to the campaign as trigger.<field>. The campaign must be triggered by "Inbound hook received".') }), _jsx(ContextHelp, { bulb: false, title: t('marketing_automation.hooks.reference.title', 'How another system posts to a hook'), children: _jsxs("div", { className: "space-y-3", children: [_jsx("pre", { className: "overflow-x-auto rounded-md border border-border bg-muted p-3 text-xs leading-relaxed", children: `curl -X POST 'https://your-shop.example/api/marketing_automation/inbound?t=<token>' \\
  -H 'Content-Type: application/json' \\
  -d '{
    "email": "customer@example.com",
    "plan": "pro",
    "source": "webinar-form"
  }'` }), _jsxs("ul", { className: "space-y-1 text-xs text-muted-foreground", children: [_jsxs("li", { children: [_jsx("code", { className: "text-foreground", children: "customerId" }), ' — ', t('marketing_automation.hooks.reference.customerId', "The customer this is about. The id arrives from outside, so it is checked against this installation before it is trusted — nobody can start a campaign for somebody else's customer.")] }), _jsxs("li", { children: [_jsx("code", { className: "text-foreground", children: "email" }), ' — ', t('marketing_automation.hooks.reference.email', 'Used to find the customer when the sender has no id. One of the two is needed; both are accepted.')] }), _jsxs("li", { children: [_jsx("code", { className: "text-foreground", children: '<anything else>' }), ' — ', t('marketing_automation.hooks.reference.rest', 'Every other field reaches the campaign as trigger.<field>, so a step can interpolate it or an audience can compare it.')] })] }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.hooks.reference.limits', 'The token is already in the URL, so no header authenticates the call. Bodies over 16 KB are refused rather than truncated. A verified signature always answers 202, whether or not the customer was found — otherwise the URL could be used to test who is on your list. What actually happened appears on the hook row here.') })] }) })] })) : null, loadFailed ? null : (_jsx(DataTable, { title: t('marketing_automation.hooks.title', 'Inbound hooks'), titleHeadingLevel: 1, titleHelp: {
                        title: t('marketing_automation.hooks.title', 'Inbound hooks'),
                        body: t('marketing_automation.help.page.hooks'),
                    }, columns: columns, data: rows, rowActions: rowActions, isLoading: loading, emptyState: (_jsx(ListEmptyState, { title: t('marketing_automation.hooks.emptyTitle', 'No inbound hooks yet'), description: t('marketing_automation.hooks.emptyBody', 'A hook is a signed URL another system posts to in order to start a campaign.') })) })), truncated ? (_jsx("div", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.list.truncated', 'This screen lists at most {count} — there are probably more. Narrow what you are looking for rather than scrolling.')
                        .replace('{count}', String(LIST_LIMIT)) })) : null] }) }));
}
