"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { RowActions } from "@open-mercato/ui/backend/RowActions";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { LineChart } from "@open-mercato/ui/backend/charts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { ListEmptyState } from "@open-mercato/ui/backend/filters/ListEmptyState";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { RecordRow } from "../../../components/RecordRow.js";
import { AiDraftBadge } from "../../../components/ai/AiDraftBadge.js";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { extractOptimisticLockConflict } from "@open-mercato/ui/backend/utils/optimisticLock";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useLockedMarketingMutation, useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { AudienceEditor } from "../../../components/AudienceEditor.js";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { TourTriggerButton } from "../../../components/TourTriggerButton.js";
import { tourAnchorProps } from "@open-mercato/shared/lib/guided-tours/anchor";
import { useUnsavedGuard } from "../../../components/useUnsavedGuard.js";
import { readApiErrorField } from "../../../components/apiError.js";
const SEGMENTS_PATH = '/api/marketing_automation/segments';
const PAGE_SIZE = 100;
/** Only a bound on a pathological installation; a tenant with a thousand segments is told rather than cut off silently. */
const MAX_PAGES = 10;
/**
 * Saved segments: define once, target from any campaign.
 *
 * The editor is the platform's own condition builder, unchanged — a segment is the same expression a campaign
 * audience is, and a second condition editor would be a second thing to keep in step.
 */
export default function SegmentsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('segments');
    const runLockedMutation = useLockedMarketingMutation('segments');
    const scopeVersion = useOrganizationScopeVersion();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const [rows, setRows] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const [selected, setSelected] = React.useState(null);
    const [draft, setDraft] = React.useState({
        name: '',
        description: '',
        expression: null,
    });
    const [saving, setSaving] = React.useState(false);
    const [members, setMembers] = React.useState(null);
    const [counting, setCounting] = React.useState(false);
    const [history, setHistory] = React.useState(null);
    const [overlapWith, setOverlapWith] = React.useState('');
    const [overlap, setOverlap] = React.useState(null);
    const [acting, setActing] = React.useState(false);
    const [truncated, setTruncated] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            /**
             * Every page, not the first hundred.
             *
             * This screen asked for one page and showed whatever came back, so a tenant past a hundred segments could
             * not reach the rest — and the endpoint had no `page` parameter to reach them with. Walked here rather than
             * given a pager because a segment list is a curated set an operator scans, not a feed; the ceiling below
             * only exists so a pathological installation cannot make this loop the page's problem.
             */
            const collected = [];
            let total = 0;
            for (let page = 1; page <= MAX_PAGES; page += 1) {
                const result = await apiCall(`${SEGMENTS_PATH}?pageSize=${PAGE_SIZE}&page=${page}`);
                /**
                 * A non-ok FIRST page is a failure, not an empty list.
                 *
                 * `apiCall` resolves rather than throwing on 401/403/500, so an expired session fell through to an
                 * empty `collected` and the screen rendered "No segments yet" — a claim about data nobody managed to
                 * read, which is the one lie this module's other eight list screens were each written to avoid. A
                 * later page failing is a partial result and still worth showing, so only the first one reports.
                 */
                if (!result.ok || !Array.isArray(result.result?.items)) {
                    if (page === 1)
                        setLoadFailed(true);
                    break;
                }
                collected.push(...result.result.items);
                total = typeof result.result.total === 'number' ? result.result.total : collected.length;
                if (result.result.items.length < PAGE_SIZE || collected.length >= total)
                    break;
            }
            setRows(collected);
            setTruncated(total > collected.length);
        }
        catch {
            setLoadFailed(true);
        }
        finally {
            setLoading(false);
        }
    }, []);
    const [rfmCounts, setRfmCounts] = React.useState([]);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/rfm/distribution').then((result) => {
            if (result.ok)
                setRfmCounts(result.result?.groups ?? []);
        });
    }, [scopeVersion]);
    /**
     * What the editor was last loaded with, so "has this been edited" is answerable.
     *
     * An audience expression is built by clicking through a condition tree — minutes of work with nothing
     * written down anywhere — and picking another segment from the list simply overwrote it. No warning, no way
     * back. The baseline is compared structurally rather than tracking a dirty flag per field, because the
     * expression is a nested object and a flag would have to be set from inside the builder.
     */
    const [baseline, setBaseline] = React.useState(JSON.stringify({ name: '', description: '', expression: null }));
    const isDirty = JSON.stringify(draft) !== baseline;
    const applyDraft = (next) => {
        setDraft(next);
        setBaseline(JSON.stringify(next));
    };
    /**
     * The same protection for leaving the SCREEN, not just for switching segments.
     *
     * `leaveDraft` covers picking another segment; this covers the breadcrumb, a sidebar link and the browser's
     * back button — the routes out that an unfinished audience expression was previously lost through.
     */
    useUnsavedGuard(isDirty, async () => confirm({
        title: t('marketing_automation.segments.discardTitle', 'Discard unsaved changes?'),
        text: t('marketing_automation.segments.discardText', 'This segment has changes that have not been saved. Leaving now loses them.'),
        variant: 'destructive',
    }));
    /** Asks before throwing away work, and only when there is work to throw away. */
    const leaveDraft = async () => {
        if (!isDirty)
            return true;
        return confirm({
            title: t('marketing_automation.segments.discardTitle', 'Discard unsaved changes?'),
            text: t('marketing_automation.segments.discardText', 'This segment has changes that have not been saved. Leaving now loses them.'),
        });
    };
    const startNew = async () => {
        if (!(await leaveDraft()))
            return;
        setSelected(null);
        setMembers(null);
        applyDraft({ name: '', description: '', expression: null });
    };
    const startEdit = async (row) => {
        if (!(await leaveDraft()))
            return;
        setSelected(row);
        setMembers(null);
        applyDraft({ name: row.name, description: row.description ?? '', expression: row.expression });
    };
    /** Used after a save or a delete, where there is nothing left to lose and nothing to ask about. */
    const resetDraft = () => {
        setSelected(null);
        setMembers(null);
        applyDraft({ name: '', description: '', expression: null });
    };
    const save = async () => {
        setSaving(true);
        try {
            const payload = {
                name: draft.name,
                description: draft.description.trim() || undefined,
                expression: draft.expression,
            };
            if (selected) {
                await runLockedMutation({ optimisticLockUpdatedAt: selected.updatedAt }, () => apiCallOrThrow(`${SEGMENTS_PATH}/${selected.id}`, {
                    method: 'PUT',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ ...payload, description: draft.description.trim() || null, updatedAt: selected.updatedAt }),
                }));
            }
            else {
                await runMutation(() => apiCallOrThrow(SEGMENTS_PATH, {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify(payload),
                }));
            }
            flash(t('marketing_automation.segments.saved', 'Segment saved.'), 'success');
            resetDraft();
            await load();
        }
        catch (error) {
            if (!extractOptimisticLockConflict(error)) {
                const code = readApiErrorField(error, 'code');
                flash(code === 'marketing_automation.errors.segmentSelfReference'
                    ? t('marketing_automation.errors.segmentSelfReference', 'A segment cannot be defined in terms of other segments.')
                    : t('marketing_automation.segments.saveFailed', 'Could not save the segment.'), 'error');
            }
            else {
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
            }
        }
        finally {
            setSaving(false);
        }
    };
    const remove = async (row) => {
        const confirmed = await confirm({
            text: t('marketing_automation.segments.confirmDelete', 'Remove this segment? Campaigns that target it will match nobody.'),
            variant: 'destructive',
        });
        if (!confirmed)
            return;
        try {
            await runLockedMutation({ optimisticLockUpdatedAt: row.updatedAt }, () => apiCallOrThrow(`${SEGMENTS_PATH}/${row.id}`, { method: 'DELETE' }));
            if (selected?.id === row.id)
                resetDraft();
            await load();
        }
        catch (error) {
            if (!extractOptimisticLockConflict(error)) {
                flash(t('marketing_automation.segments.deleteFailed', 'Could not remove the segment.'), 'error');
            }
            else {
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
            }
        }
    };
    const showMembers = async (row) => {
        // This loads another segment into the editor too, so it asks the same question.
        if (!(await leaveDraft()))
            return;
        setCounting(true);
        setMembers(null);
        setHistory(null);
        setOverlap(null);
        setSelected(row);
        applyDraft({ name: row.name, description: row.description ?? '', expression: row.expression });
        try {
            const [membersResult, historyResult] = await Promise.all([
                apiCall(`${SEGMENTS_PATH}/${row.id}/members`),
                apiCall(`${SEGMENTS_PATH}/${row.id}/history`),
            ]);
            setMembers(membersResult.ok ? (membersResult.result ?? {}) : {});
            setHistory(historyResult.ok && Array.isArray(historyResult.result?.items) ? historyResult.result.items : []);
        }
        catch {
            flash(t('marketing_automation.segments.membersFailed', 'Could not resolve the members.'), 'error');
        }
        finally {
            setCounting(false);
        }
    };
    const compareWith = async (row, otherId) => {
        setOverlap(null);
        try {
            const result = await apiCall(`${SEGMENTS_PATH}/overlap?a=${row.id}&b=${otherId}`);
            setOverlap(result.ok ? (result.result ?? {}) : {});
        }
        catch {
            flash(t('marketing_automation.segments.overlapFailed', 'Could not compare the segments.'), 'error');
        }
    };
    /**
     * Starts a bulk action and hands the progress job to the shared top bar.
     *
     * Nothing is awaited beyond the 202: the work outlives this page, which is the entire reason it is a queued
     * job rather than a loop in the browser.
     */
    const runAction = async (row, action) => {
        const confirmed = await confirm({
            text: t('marketing_automation.segments.confirmAction', 'Apply this to everybody currently in the segment?'),
        });
        if (!confirmed)
            return;
        setActing(true);
        try {
            await runMutation(() => apiCallOrThrow(`${SEGMENTS_PATH}/${row.id}/actions`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(action),
            }));
            flash(t('marketing_automation.segments.actionQueued', 'Started. Watch it in the progress bar at the top.'), 'success');
        }
        catch (error) {
            /**
             * A refusal and a failure are different answers, and "could not start" reads as the second.
             *
             * Tagging goes through the CRM's own grant, so an author who may write campaigns can still be
             * refused here — and an operator told only that it "could not start" has no reason to suspect a
             * permission and will try again.
             */
            const code = readApiErrorField(error, 'code');
            flash(code === 'marketing_automation.errors.progressUnavailable'
                ? t('marketing_automation.errors.progressUnavailable', 'This installation cannot track background work, so bulk actions are unavailable.')
                : code === 'marketing_automation.errors.tagGrantRequired'
                    ? t('marketing_automation.errors.tagGrantRequired', 'Tagging customers needs permission to manage customer activities. Ask an administrator for it.')
                    : t('marketing_automation.segments.actionFailed', 'Could not start the action.'), 'error');
        }
        finally {
            setActing(false);
        }
    };
    const columns = React.useMemo(() => [
        {
            accessorKey: 'name',
            header: t('marketing_automation.segments.columns.name', 'Name'),
            cell: ({ row }) => (_jsxs("span", { className: "inline-flex items-center gap-2", children: [row.original.name, _jsx(AiDraftBadge, { origin: row.original.origin, reviewedAt: row.original.reviewedAt })] })),
        },
        {
            accessorKey: 'slug',
            header: t('marketing_automation.segments.columns.reference', 'Reference'),
            cell: ({ row }) => _jsx("span", { className: "font-mono text-xs", children: row.original.slug }),
        },
        {
            id: 'actions',
            header: '',
            cell: ({ row }) => (_jsx(RowActions, { items: [
                    { id: 'members', label: t('marketing_automation.segments.members', 'Members'), onSelect: () => { void showMembers(row.original); } },
                    { id: 'edit', label: t('marketing_automation.segments.edit', 'Edit'), onSelect: () => { void startEdit(row.original); } },
                    {
                        id: 'remove',
                        label: t('marketing_automation.action.removeNode', 'Remove'),
                        destructive: true,
                        onSelect: () => { void remove(row.original); },
                    },
                ] })),
        },
        /**
         * The unsaved-work guard depends on every closure this memo captures, so they all belong in the deps.
         *
         * With `[t, selected]` the row buttons kept `startEdit` and `showMembers` from the render where `selected` last
         * changed — and with them a stale `isDirty`. Build a condition tree without changing the selection, click Edit
         * on another segment, and `leaveDraft()` saw `isDirty === false`: no confirm, and minutes of work gone. Exactly
         * the loss the guard was added to prevent, defeated by a dependency list.
         */
    ], [t, startEdit, showMembers, remove]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: AUDIENCE_TABS }), _jsxs("div", { className: "mb-4 space-y-3", children: [_jsx("div", { className: "text-sm font-medium", children: t('marketing_automation.rfm.distribution', 'RFM distribution') }), _jsx("div", { className: "grid gap-2 md:grid-cols-3", children: ['champions', 'loyal', 'needs_attention', 'at_risk', 'hibernating'].map((group) => {
                                const count = rfmCounts.find((row) => row.group === group)?.count ?? 0;
                                const label = group === 'champions'
                                    ? t('marketing_automation.rfm.vip', 'VIP')
                                    : group === 'loyal'
                                        ? t('marketing_automation.rfm.loyal', 'Loyal')
                                        : group === 'needs_attention'
                                            ? t('marketing_automation.rfm.needsAttention', 'Needs Attention')
                                            : group === 'at_risk'
                                                ? t('marketing_automation.rfm.atRisk', 'At-Risk')
                                                : t('marketing_automation.rfm.hibernating', 'Hibernating');
                                return (_jsxs("div", { className: "rounded-md border border-border p-3 text-sm", children: [_jsx("div", { className: "font-medium", children: label }), _jsx("div", { className: "text-muted-foreground", children: count })] }, group));
                            }) }), _jsx("div", { className: "flex flex-wrap gap-2", children: ['champions', 'loyal', 'needs_attention', 'at_risk', 'hibernating'].map((group) => (_jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => {
                                    applyDraft({
                                        name: group === 'champions' ? 'VIP' : group === 'loyal' ? 'Loyal' : group === 'at_risk' ? 'At-Risk' : group === 'hibernating' ? 'Hibernating' : 'Needs Attention',
                                        description: '',
                                        expression: (group === 'champions'
                                            ? { operator: 'AND', rules: [{ field: 'rfm.total', operator: '>=', value: 12 }] }
                                            : group === 'loyal'
                                                ? { operator: 'AND', rules: [{ field: 'rfm.frequency', operator: '>=', value: 4 }] }
                                                : group === 'at_risk'
                                                    ? { operator: 'AND', rules: [{ field: 'rfm.recency', operator: '<=', value: 2 }] }
                                                    : group === 'hibernating'
                                                        ? { operator: 'AND', rules: [{ field: 'rfm.recency', operator: '<=', value: 2 }] }
                                                        : { operator: 'AND', rules: [{ field: 'rfm.recency', operator: '=', value: 3 }] }),
                                    });
                                }, children: group === 'champions' ? t('marketing_automation.rfm.vip', 'VIP') : group === 'loyal' ? t('marketing_automation.rfm.loyal', 'Loyal') : group === 'at_risk' ? t('marketing_automation.rfm.atRisk', 'At-Risk') : group === 'hibernating' ? t('marketing_automation.rfm.hibernating', 'Hibernating') : t('marketing_automation.rfm.needsAttention', 'Needs Attention') }, group))) })] }), ConfirmDialogElement, loadFailed ? (_jsx("div", { className: "mb-3", children: _jsx(ErrorMessage, { label: t('marketing_automation.segments.loadFailed', 'Could not load the segments.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.runs.retry', 'Try again') })) }) })) : null, _jsxs("div", { className: "grid gap-6 lg:grid-cols-[1fr_28rem]", children: [_jsxs("div", { className: "space-y-4", children: [_jsx(DataTable, { title: t('marketing_automation.segments.title', 'Segments'), titleHeadingLevel: 1, titleHelp: {
                                        title: t('marketing_automation.segments.title', 'Segments'),
                                        body: t('marketing_automation.help.page.segments'),
                                    }, columns: columns, data: rows, isLoading: loading, emptyState: (_jsx(ListEmptyState, { title: t('marketing_automation.segments.emptyTitle', 'No segments yet'), description: t('marketing_automation.segments.emptyBody', 'A segment is an audience you name once and target from any campaign — with "segments contains <reference>".') })) }), truncated ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.segments.truncated', 'This installation has more segments than this screen lists. Narrow what you are looking for from the campaign audience builder instead.') })) : null, counting ? _jsx(Spinner, {}) : null, selected && history && history.length > 1 ? (_jsxs("div", { children: [_jsx(SectionHeader, { title: t('marketing_automation.segments.history', 'Size over time'), help: {
                                                title: t('marketing_automation.segments.history', 'Size over time'),
                                                body: t('marketing_automation.help.segments.history'),
                                            } }), _jsx(LineChart, { data: history, index: "day", categories: ['size'], categoryLabels: { size: t('marketing_automation.segments.size', 'Members') }, curveType: "monotone", emptyMessage: t('marketing_automation.segments.noHistory', 'No sizes recorded yet.') })] })) : selected && history ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.segments.historyPending', 'Sizes are recorded once a day, so a trend appears from tomorrow.') })) : null, selected ? (_jsxs("div", { className: "space-y-2", children: [_jsx(SectionHeader, { title: t('marketing_automation.segments.tools', 'Compare and act'), help: {
                                                title: t('marketing_automation.segments.tools', 'Compare and act'),
                                                body: t('marketing_automation.help.segments.tools'),
                                            } }), _jsxs("div", { className: "flex flex-wrap items-end gap-2", children: [_jsxs("div", { className: "w-64 space-y-1", children: [_jsx(Label, { htmlFor: "overlap-with", children: t('marketing_automation.segments.overlapWith', 'Overlap with') }), _jsxs(Select, { value: overlapWith || undefined, onValueChange: (value) => {
                                                                setOverlapWith(value);
                                                                void compareWith(selected, value);
                                                            }, children: [_jsx(SelectTrigger, { id: "overlap-with", className: "w-full", children: _jsx(SelectValue, { placeholder: t('marketing_automation.segments.pickSegment', 'Pick a segment') }) }), _jsx(SelectContent, { children: rows.filter((row) => row.id !== selected.id).map((row) => (_jsx(SelectItem, { value: row.id, children: row.name }, row.id))) })] })] }), _jsx(Button, { variant: "outline", disabled: acting, onClick: () => void runAction(selected, { kind: 'add_points', points: 10 }), children: t('marketing_automation.segments.awardPoints', 'Award 10 points to members') }), _jsx(Button, { variant: "outline", asChild: true, children: _jsx("a", { href: `${SEGMENTS_PATH}/${selected.id}/export`, download: true, children: t('marketing_automation.segments.export', 'Export CSV') }) })] }), overlap?.both !== undefined ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.segments.overlapResult', '{both} of {a} are also in {b}{qualifier}')
                                                .replace('{both}', String(overlap.both))
                                                .replace('{a}', String(overlap.a?.size ?? 0))
                                                .replace('{b}', overlap.b?.name ?? '')
                                                .replace('{qualifier}', overlap.qualifier === 'exact' ? '' : ` · ${t('marketing_automation.segments.sampleNote', 'sampled')}`) })) : null] })) : null, members ? (_jsxs("div", { className: "space-y-1", children: [_jsx(SectionHeader, { title: t('marketing_automation.segments.membersTitle', 'Members'), count: (members.items ?? []).length, help: {
                                                title: t('marketing_automation.segments.membersTitle', 'Members'),
                                                body: t('marketing_automation.help.segments.membersTitle'),
                                            } }), _jsx("div", { className: "text-xs text-muted-foreground", children: members.qualifier === 'exact'
                                                ? t('marketing_automation.segments.membersExact', 'Every candidate was checked.')
                                                : t('marketing_automation.segments.membersSample', 'A sample: {checked} candidates were checked, and the rest is decided per customer.')
                                                    .replace('{checked}', String(members.checked ?? 0)) }), (members.items ?? []).length === 0 ? (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.segments.noMembers', 'Nobody matches this segment.') })) : (_jsx("ul", { className: "space-y-1", children: (members.items ?? []).map((member) => (_jsx(RecordRow, { children: _jsx("a", { className: "truncate underline", href: `/backend/marketing/customers/${member.id}`, children: member.displayName ?? member.email ?? member.id }) }, member.id))) }))] })) : null] }), _jsxs("aside", { className: "space-y-3", children: [_jsx(SectionHeader, { title: selected
                                        ? t('marketing_automation.segments.editing', 'Editing {name}').replace('{name}', selected.name)
                                        : t('marketing_automation.segments.new', 'New segment'), help: {
                                        title: t('marketing_automation.segments.title', 'Segments'),
                                        body: t('marketing_automation.help.segments.editor'),
                                    } }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "segment-name", children: t('marketing_automation.segments.columns.name', 'Name') }), _jsx(Input, { id: "segment-name", value: draft.name, onChange: (event) => setDraft({ ...draft, name: event.target.value }) }), selected ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.segments.referenceHint', 'Referenced in an audience as {slug}. It does not change when the name does.')
                                                .replace('{slug}', selected.slug) })) : null] }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "segment-description", children: t('marketing_automation.segments.description', 'Description') }), _jsx(Input, { id: "segment-description", value: draft.description, onChange: (event) => setDraft({ ...draft, description: event.target.value }) })] }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { children: t('marketing_automation.segments.definition', 'Who is in it') }), _jsx(AudienceEditor, { value: draft.expression, onChange: (value) => setDraft({ ...draft, expression: value }) })] }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { disabled: saving || !draft.name.trim(), onClick: () => void save(), children: saving ? _jsx(Spinner, {}) : t('marketing_automation.action.save', 'Save') }), selected ? (_jsx(Button, { variant: "outline", onClick: () => { void startNew(); }, ...tourAnchorProps('marketing_automation.segments.create-button'), children: t('marketing_automation.segments.new', 'New segment') })) : (_jsx("span", { ...tourAnchorProps('marketing_automation.segments.create-button') })), _jsx(TourTriggerButton, { tourId: "marketing_automation.segments" })] })] })] })] }) }));
}
