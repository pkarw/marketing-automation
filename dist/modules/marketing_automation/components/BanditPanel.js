'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@open-mercato/ui/primitives/accordion";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
function formatWeights(weights) {
    return Object.entries(weights).map(([key, value]) => `${key.toUpperCase()} ${(value * 100).toFixed(1)}%`).join(' · ');
}
export function BanditPanel({ campaignId }) {
    const t = useT();
    const runMutation = useMarketingMutation('bandit-lock', campaignId);
    const [data, setData] = React.useState(null);
    const [lockOpen, setLockOpen] = React.useState(false);
    const [lockStepId, setLockStepId] = React.useState('');
    const [winner, setWinner] = React.useState('');
    const load = React.useCallback(async () => {
        if (!campaignId)
            return;
        const result = await apiCall(`/api/marketing_automation/bandit/${campaignId}`);
        if (result.ok && result.result)
            setData(result.result);
    }, [campaignId]);
    React.useEffect(() => { void load(); }, [load]);
    if (!campaignId)
        return null;
    if (!data)
        return _jsx(Spinner, {});
    if (data.states.length === 0) {
        return _jsx(EmptyState, { title: t('marketing_automation.v09.bandit.empty', 'Intelligent Selection has not recorded weights for this campaign yet.') });
    }
    const openLock = (state) => {
        const keys = Object.keys(state.weights);
        setLockStepId(state.stepId);
        setWinner(state.lockedWinner ?? keys[0] ?? '');
        setLockOpen(true);
    };
    const confirmLock = async () => {
        if (!lockStepId || !winner)
            return;
        await runMutation(() => apiCallOrThrow(`/api/marketing_automation/bandit/${campaignId}/lock`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ stepId: lockStepId, winner }),
        }));
        setLockOpen(false);
        await load();
    };
    const lockState = data.states.find((state) => state.stepId === lockStepId) ?? data.states[0];
    return (_jsxs("div", { className: "space-y-3 rounded-md border border-border p-4", children: [_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2", children: [_jsxs("div", { children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.v09.bandit.title', 'Intelligent Selection') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.v09.bandit.help', 'Thompson Sampling reallocates traffic toward the leading variant while every arm keeps the exploration floor.') })] }), _jsx(StatusBadge, { variant: "warning", children: t('marketing_automation.v09.bandit.floor', 'Exploration floor {pct}%').replace('{pct}', String(Math.round((data.states[0]?.explorationFloor ?? 0.1) * 100))) })] }), data.states.map((state) => (_jsxs("div", { className: "space-y-2 rounded-md border border-border p-3", children: [_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2", children: [_jsx("span", { className: "font-mono text-xs text-muted-foreground", children: state.stepId }), _jsxs("div", { className: "flex items-center gap-2", children: [state.coldStart ? _jsx(StatusBadge, { variant: "neutral", children: t('marketing_automation.v09.bandit.coldStart', 'Collecting baseline data') }) : _jsx(StatusBadge, { variant: "success", children: t('marketing_automation.v09.bandit.active', 'Weights update on a schedule') }), state.lockedWinner ? _jsxs(StatusBadge, { variant: "success", children: [t('marketing_automation.v09.bandit.locked', 'Winner locked'), ": ", state.lockedWinner.toUpperCase()] }) : null, _jsx(Button, { size: "sm", disabled: Boolean(state.lockedWinner), onClick: () => openLock(state), children: t('marketing_automation.v09.bandit.lock', 'Lock winner') })] })] }), Object.entries(state.weights).map(([key, value]) => (_jsxs("div", { className: "space-y-1", children: [_jsxs("div", { className: "flex justify-between text-sm", children: [_jsx("span", { children: t('marketing_automation.canvas.variant.letter', 'Variant {letter}').replace('{letter}', key.toUpperCase()) }), _jsxs("span", { children: [(value * 100).toFixed(1), "%"] })] }), _jsx(Progress, { value: value * 100 })] }, key))), state.lastRecalculatedAt ? (_jsxs("p", { className: "text-xs text-muted-foreground", children: [t('marketing_automation.v09.bandit.lastRecalc', 'Last weight update'), ": ", formatDateTime(state.lastRecalculatedAt)] })) : null] }, state.stepId))), _jsx(Accordion, { type: "single", collapsible: true, children: _jsxs(AccordionItem, { value: "history", children: [_jsx(AccordionTrigger, { children: t('marketing_automation.v09.bandit.history', 'Weight history') }), _jsx(AccordionContent, { children: data.logs.length === 0 ? (_jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.v09.bandit.noHistory', 'No weight changes have been recorded yet.') })) : (_jsx("ul", { className: "space-y-2 text-sm", children: data.logs.map((log) => (_jsxs("li", { children: [formatDateTime(log.createdAt), " \u00B7 ", log.stepId, ": ", formatWeights(log.previousWeights), " \u2192 ", formatWeights(log.nextWeights)] }, `${log.stepId}-${log.createdAt}`))) })) })] }) }), _jsx(Dialog, { open: lockOpen, onOpenChange: setLockOpen, children: _jsxs(DialogContent, { children: [_jsxs(DialogHeader, { children: [_jsx(DialogTitle, { children: t('marketing_automation.v09.bandit.lock', 'Lock winner') }), _jsx(DialogDescription, { children: t('marketing_automation.v09.bandit.lockConfirm', 'From now on every remaining send uses the variant you lock. This cannot be undone from this screen.') })] }), _jsxs(Select, { value: winner, onValueChange: setWinner, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: Object.keys(lockState?.weights ?? {}).map((key) => (_jsx(SelectItem, { value: key, children: t('marketing_automation.canvas.variant.letter', 'Variant {letter}').replace('{letter}', key.toUpperCase()) }, key))) })] }), _jsxs(DialogFooter, { children: [_jsx(Button, { type: "button", variant: "outline", onClick: () => setLockOpen(false), children: t('marketing_automation.action.cancel', 'Cancel') }), _jsx(Button, { type: "button", onClick: () => void confirmLock(), children: t('marketing_automation.v09.bandit.lock', 'Lock winner') })] })] }) })] }));
}
