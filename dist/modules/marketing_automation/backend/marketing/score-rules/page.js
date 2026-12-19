"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { RowActions } from "@open-mercato/ui/backend/RowActions";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ListEmptyState } from "@open-mercato/ui/backend/filters/ListEmptyState";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { extractOptimisticLockConflict } from "@open-mercato/ui/backend/utils/optimisticLock";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useLockedMarketingMutation, useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { AudienceEditor } from "../../../components/AudienceEditor.js";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { useUnsavedGuard } from "../../../components/useUnsavedGuard.js";
import { readApiErrorField } from "../../../components/apiError.js";
const RULES_PATH = '/api/marketing_automation/score-rules';
const PAGE_SIZE = 100;
const EMPTY_DRAFT = { name: '', description: '', expression: null, points: '10', isEnabled: true };
function draftFrom(row) {
    return {
        name: row.name,
        description: row.description ?? '',
        expression: row.expression,
        points: String(row.points),
        isEnabled: row.isEnabled,
    };
}
/** A whole, non-zero number, or null — the same rule the server applies, checked before the round trip. */
function parsePoints(value) {
    const parsed = Number(value.trim());
    if (!value.trim() || !Number.isInteger(parsed) || parsed === 0)
        return null;
    return parsed;
}
function formatPoints(points) {
    return points > 0 ? `+${points}` : String(points);
}
/**
 * Score rules: points for who a customer is.
 *
 * The condition editor is the platform's condition builder, as on the segments screen — a rule's condition IS an
 * audience expression. Saving queues a pass that applies the change to every customer; the customer profile can
 * recalculate one customer immediately.
 */
export default function ScoreRulesPage() {
    const t = useT();
    const runMutation = useMarketingMutation('score_rules');
    const runLockedMutation = useLockedMarketingMutation('score_rules');
    const scopeVersion = useOrganizationScopeVersion();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const [rows, setRows] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const [selected, setSelected] = React.useState(null);
    const [draft, setDraft] = React.useState(EMPTY_DRAFT);
    const [baseline, setBaseline] = React.useState(JSON.stringify(EMPTY_DRAFT));
    const [saving, setSaving] = React.useState(false);
    const [truncated, setTruncated] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const result = await apiCall(`${RULES_PATH}?pageSize=${PAGE_SIZE}&page=1`);
            if (!result.ok || !Array.isArray(result.result?.items)) {
                setLoadFailed(true);
                return;
            }
            setRows(result.result.items);
            // Only the first two hundred rules are evaluated, so a longer list is a problem to show, not to page through.
            setTruncated(typeof result.result.total === 'number' && result.result.total > result.result.items.length);
        }
        catch {
            setLoadFailed(true);
        }
        finally {
            setLoading(false);
        }
    }, []);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    const isDirty = JSON.stringify(draft) !== baseline;
    const applyDraft = (next) => {
        setDraft(next);
        setBaseline(JSON.stringify(next));
    };
    useUnsavedGuard(isDirty, async () => confirm({
        title: t('marketing_automation.scoreRules.discardTitle', 'Discard unsaved changes?'),
        text: t('marketing_automation.scoreRules.discardText', 'This rule has changes that have not been saved. Leaving now loses them.'),
        variant: 'destructive',
    }));
    const leaveDraft = async () => {
        if (!isDirty)
            return true;
        return confirm({
            title: t('marketing_automation.scoreRules.discardTitle', 'Discard unsaved changes?'),
            text: t('marketing_automation.scoreRules.discardText', 'This rule has changes that have not been saved. Leaving now loses them.'),
        });
    };
    const startNew = async () => {
        if (!(await leaveDraft()))
            return;
        setSelected(null);
        applyDraft(EMPTY_DRAFT);
    };
    const startEdit = async (row) => {
        if (!(await leaveDraft()))
            return;
        setSelected(row);
        applyDraft(draftFrom(row));
    };
    const resetDraft = () => {
        setSelected(null);
        applyDraft(EMPTY_DRAFT);
    };
    const points = parsePoints(draft.points);
    const save = async () => {
        if (points === null)
            return;
        setSaving(true);
        try {
            const payload = {
                name: draft.name,
                expression: draft.expression,
                points,
                isEnabled: draft.isEnabled,
            };
            if (selected) {
                await runLockedMutation({ optimisticLockUpdatedAt: selected.updatedAt }, () => apiCallOrThrow(`${RULES_PATH}/${selected.id}`, {
                    method: 'PUT',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ ...payload, description: draft.description.trim() || null, updatedAt: selected.updatedAt }),
                }));
            }
            else {
                await runMutation(() => apiCallOrThrow(RULES_PATH, {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ ...payload, description: draft.description.trim() || undefined }),
                }));
            }
            flash(t('marketing_automation.scoreRules.saved', 'Rule saved. Scores are being recalculated in the background.'), 'success');
            resetDraft();
            await load();
        }
        catch (error) {
            if (!extractOptimisticLockConflict(error)) {
                const code = readApiErrorField(error, 'code');
                flash(code === 'marketing_automation.errors.scoreRuleSelfReference'
                    ? t('marketing_automation.errors.scoreRuleSelfReference', 'A score rule cannot use the score or segments in its condition.')
                    : t('marketing_automation.scoreRules.saveFailed', 'Could not save the rule.'), 'error');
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
            text: t('marketing_automation.scoreRules.confirmDelete', 'Remove this rule? Everybody it awarded points to loses them.'),
            variant: 'destructive',
        });
        if (!confirmed)
            return;
        try {
            await runLockedMutation({ optimisticLockUpdatedAt: row.updatedAt }, () => apiCallOrThrow(`${RULES_PATH}/${row.id}`, { method: 'DELETE' }));
            if (selected?.id === row.id)
                resetDraft();
            await load();
        }
        catch (error) {
            if (!extractOptimisticLockConflict(error)) {
                flash(t('marketing_automation.scoreRules.deleteFailed', 'Could not remove the rule.'), 'error');
            }
            else {
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
            }
        }
    };
    const columns = React.useMemo(() => [
        { accessorKey: 'name', header: t('marketing_automation.scoreRules.columns.name', 'Name') },
        {
            accessorKey: 'points',
            header: t('marketing_automation.scoreRules.columns.points', 'Points'),
            cell: ({ row }) => _jsx("span", { className: "font-mono text-sm", children: formatPoints(row.original.points) }),
        },
        {
            accessorKey: 'isEnabled',
            header: t('marketing_automation.scoreRules.columns.status', 'Status'),
            cell: ({ row }) => (_jsx(StatusBadge, { variant: row.original.isEnabled ? 'success' : 'neutral', dot: true, children: row.original.isEnabled
                    ? t('marketing_automation.scoreRules.enabled', 'Active')
                    : t('marketing_automation.scoreRules.disabled', 'Off') })),
        },
        {
            id: 'actions',
            header: '',
            cell: ({ row }) => (_jsx(RowActions, { items: [
                    { id: 'edit', label: t('marketing_automation.scoreRules.edit', 'Edit'), onSelect: () => { void startEdit(row.original); } },
                    {
                        id: 'remove',
                        label: t('marketing_automation.action.removeNode', 'Remove'),
                        destructive: true,
                        onSelect: () => { void remove(row.original); },
                    },
                ] })),
        },
        // Every closure the row buttons call is a dependency, or they keep a stale `isDirty` and skip the unsaved guard.
    ], [t, startEdit, remove]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: AUDIENCE_TABS }), ConfirmDialogElement, loadFailed ? (_jsx("div", { className: "mb-3", children: _jsx(ErrorMessage, { label: t('marketing_automation.scoreRules.loadFailed', 'Could not load the score rules.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.runs.retry', 'Try again') })) }) })) : null, _jsxs("div", { className: "grid gap-6 lg:grid-cols-[1fr_28rem]", children: [_jsxs("div", { className: "space-y-4", children: [_jsx(DataTable, { title: t('marketing_automation.scoreRules.title', 'Score rules'), titleHeadingLevel: 1, titleHelp: {
                                        title: t('marketing_automation.scoreRules.title', 'Score rules'),
                                        body: t('marketing_automation.help.page.scoreRules'),
                                    }, columns: columns, data: rows, isLoading: loading, emptyState: (_jsx(ListEmptyState, { title: t('marketing_automation.scoreRules.emptyTitle', 'No score rules yet'), description: t('marketing_automation.scoreRules.emptyBody', 'A score rule awards points for who a customer is — where they live, which tags they have, how much they have spent — on top of what campaigns award.') })) }), truncated ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.scoreRules.truncated', 'Only the first {count} rules are listed and evaluated.')
                                        .replace('{count}', String(rows.length)) })) : null] }), _jsxs("aside", { className: "space-y-3", children: [_jsx(SectionHeader, { title: selected
                                        ? t('marketing_automation.scoreRules.editing', 'Editing {name}').replace('{name}', selected.name)
                                        : t('marketing_automation.scoreRules.new', 'New rule'), help: {
                                        title: t('marketing_automation.scoreRules.title', 'Score rules'),
                                        body: t('marketing_automation.help.scoreRules.editor'),
                                    } }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "score-rule-name", children: t('marketing_automation.scoreRules.columns.name', 'Name') }), _jsx(Input, { id: "score-rule-name", value: draft.name, onChange: (event) => setDraft({ ...draft, name: event.target.value }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.scoreRules.nameHint', 'Shown in a customer\'s score history as the reason for the points.') })] }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "score-rule-description", children: t('marketing_automation.scoreRules.description', 'Description') }), _jsx(Input, { id: "score-rule-description", value: draft.description, onChange: (event) => setDraft({ ...draft, description: event.target.value }) })] }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "score-rule-points", children: t('marketing_automation.scoreRules.columns.points', 'Points') }), _jsx(Input, { id: "score-rule-points", inputMode: "numeric", value: draft.points, onChange: (event) => setDraft({ ...draft, points: event.target.value }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: points === null
                                                ? t('marketing_automation.scoreRules.pointsInvalid', 'A whole number other than zero. Negative numbers deduct.')
                                                : t('marketing_automation.scoreRules.pointsHint', 'Negative numbers deduct.') })] }), _jsxs("div", { className: "flex items-center gap-2", children: [_jsx(Switch, { id: "score-rule-enabled", checked: draft.isEnabled, onCheckedChange: (checked) => setDraft({ ...draft, isEnabled: checked }) }), _jsx(Label, { htmlFor: "score-rule-enabled", children: t('marketing_automation.scoreRules.enabled', 'Active') })] }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { children: t('marketing_automation.scoreRules.definition', 'Who gets the points') }), _jsx(AudienceEditor, { value: draft.expression, onChange: (value) => setDraft({ ...draft, expression: value }), excludeScore: true }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.scoreRules.definitionHint', 'Anything a campaign audience can use except the score itself and segments. With no condition, everybody gets the points.') })] }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { disabled: saving || !draft.name.trim() || points === null, onClick: () => void save(), children: saving ? _jsx(Spinner, {}) : t('marketing_automation.action.save', 'Save') }), selected ? (_jsx(Button, { variant: "outline", onClick: () => { void startNew(); }, children: t('marketing_automation.scoreRules.new', 'New rule') })) : null] })] })] })] }) }));
}
