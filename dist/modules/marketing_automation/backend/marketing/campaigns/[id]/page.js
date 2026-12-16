'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { ErrorMessage } from "@open-mercato/ui/backend/detail/ErrorMessage";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Input } from "@open-mercato/ui/primitives/input";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav } from "../../../../components/MarketingNav.js";
import { addStepToVariant, deriveCanvasGraph, findStepInTree, moveStepInTree, removeStepFromTree, updateStepInTree, } from "../../../../lib/engine/canvas-tree.js";
function createDefaultStep(type) {
    const id = `step-${type}-${Date.now().toString(36)}`;
    switch (type) {
        case 'send_email':
            return { id, type, label: 'Send email', params: { subject: 'Hello {{customer.displayName}}', html: '<p>Your message here.</p>', trackOpens: true, trackClicks: true } };
        case 'wait':
            return { id, type, label: 'Wait 1 day', params: { durationMinutes: 1440 } };
        case 'add_tag':
            return { id, type, label: 'Add tag', params: { tagId: 'engaged' } };
        case 'add_points':
            return { id, type, label: 'Add points', params: { points: 10, reason: 'Campaign reward' } };
        case 'assign_owner':
            return { id, type, label: 'Assign owner', params: { ownerUserId: '' } };
        case 'notify':
            return { id, type, label: 'Notify team', params: { title: 'Campaign milestone', body: 'Customer reached milestone.' } };
        case 'emit_signal':
            return { id, type, label: 'Emit webhook signal', params: { topic: 'campaign.milestone' } };
        case 'issue_referral':
            return { id, type, label: 'Issue referral code', params: { prefix: 'REF' } };
        case 'nps_survey':
            return { id, type, label: 'Ask NPS question', params: { subject: 'Quick feedback', question: 'How likely are you to recommend us?' } };
        case 'split':
            return {
                id,
                type,
                label: 'A/B Split',
                params: {
                    variants: [
                        { key: 'lane_a', label: 'Variant A', weight: 50, steps: [] },
                        { key: 'lane_b', label: 'Variant B', weight: 50, steps: [] },
                    ],
                },
            };
        default:
            return { id, type, label: type, params: {} };
    }
}
export default function CampaignEditorPage({ params }) {
    const pathname = usePathname();
    const campaignId = params?.id ?? pathname?.split('/').filter(Boolean).pop() ?? '';
    const t = useT();
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const [tab, setTab] = React.useState('builder');
    const [palette, setPalette] = React.useState(null);
    const [name, setName] = React.useState('');
    const [description, setDescription] = React.useState('');
    const [isEnabled, setIsEnabled] = React.useState(false);
    const [updatedAt, setUpdatedAt] = React.useState('');
    const [waitingRuns, setWaitingRuns] = React.useState(0);
    const [triggers, setTriggers] = React.useState([]);
    const [definition, setDefinition] = React.useState({ steps: [], reentryPolicy: 'once' });
    const [selectedNodeId, setSelectedNodeId] = React.useState(null);
    const [saving, setSaving] = React.useState(false);
    const [validationIssues, setValidationIssues] = React.useState([]);
    const [previewSubjectId, setPreviewSubjectId] = React.useState('');
    const [previewResult, setPreviewResult] = React.useState(null);
    const [previewLoading, setPreviewLoading] = React.useState(false);
    const [analytics, setAnalytics] = React.useState(null);
    const [analyticsLoading, setAnalyticsLoading] = React.useState(false);
    const loadData = React.useCallback(async () => {
        if (!campaignId)
            return;
        setLoading(true);
        setError(null);
        const [detailRes, paletteRes] = await Promise.all([
            apiCall(`/api/marketing_automation/campaigns/${campaignId}`),
            apiCall('/api/marketing_automation/palette'),
        ]);
        if (!detailRes.ok || !detailRes.result) {
            setError(t('marketing_automation.errors.loadFailed', 'Failed to load campaign'));
            setLoading(false);
            return;
        }
        const c = detailRes.result;
        setName(c.name);
        setDescription(c.description ?? '');
        setIsEnabled(c.isEnabled);
        setUpdatedAt(c.updatedAt);
        setWaitingRuns(c.waitingRuns);
        setTriggers(c.triggers ?? []);
        setDefinition({
            audience: c.definition?.audience ?? null,
            steps: Array.isArray(c.definition?.steps) ? c.definition.steps : [],
            reentryPolicy: c.definition?.reentryPolicy ?? 'once',
            reentryCooldownDays: c.definition?.reentryCooldownDays ?? null,
            sendPolicy: c.definition?.sendPolicy ?? {},
            layout: c.definition?.layout,
        });
        if (paletteRes.ok && paletteRes.result)
            setPalette(paletteRes.result);
        setLoading(false);
    }, [campaignId, t]);
    React.useEffect(() => {
        void loadData();
    }, [loadData]);
    const loadAnalytics = React.useCallback(async () => {
        if (!campaignId)
            return;
        setAnalyticsLoading(true);
        const res = await apiCall(`/api/marketing_automation/campaigns/${campaignId}/analytics?windowDays=30`);
        if (res.ok && res.result)
            setAnalytics(res.result);
        setAnalyticsLoading(false);
    }, [campaignId]);
    React.useEffect(() => {
        if (tab === 'analytics')
            void loadAnalytics();
    }, [tab, loadAnalytics]);
    const graph = React.useMemo(() => deriveCanvasGraph({
        triggers,
        hasAudience: Boolean(definition.audience),
        steps: definition.steps,
        layout: definition.layout,
    }), [triggers, definition]);
    const selectedStep = React.useMemo(() => (selectedNodeId ? findStepInTree(definition.steps, selectedNodeId) : null), [definition.steps, selectedNodeId]);
    async function handleSave() {
        if (!campaignId)
            return;
        setSaving(true);
        setValidationIssues([]);
        const res = await apiCall(`/api/marketing_automation/campaigns/${campaignId}/save-graph`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                ...(updatedAt ? { 'x-if-unmodified-since': updatedAt } : {}),
            },
            body: JSON.stringify({
                name: name.trim(),
                description: description.trim() || null,
                triggers,
                definition,
            }),
        });
        setSaving(false);
        if (!res.ok) {
            if (res.status === 409) {
                flash(t('marketing_automation.errors.conflict', 'Campaign was modified elsewhere; reload to merge changes.'), 'error');
            }
            else {
                setValidationIssues(res.result?.issues ?? []);
                flash(t('marketing_automation.errors.saveFailed', 'Campaign validation failed — check issues below.'), 'error');
            }
            return;
        }
        if (res.result?.updatedAt)
            setUpdatedAt(res.result.updatedAt);
        if (typeof res.result?.waitingRuns === 'number')
            setWaitingRuns(res.result.waitingRuns);
        flash(t('marketing_automation.campaign.saved', 'Campaign journey saved'), 'success');
    }
    async function handleToggleEnabled() {
        if (!campaignId)
            return;
        const res = await apiCall(`/api/marketing_automation/campaigns/${campaignId}/enabled`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isEnabled: !isEnabled }),
        });
        if (!res.ok || !res.result) {
            flash(t('marketing_automation.errors.saveFailed', 'Could not change campaign state'), 'error');
            return;
        }
        setIsEnabled(res.result.isEnabled);
        setUpdatedAt(res.result.updatedAt);
        flash(res.result.isEnabled ? 'Campaign enabled' : 'Campaign disabled', 'success');
    }
    async function handleTestSend() {
        if (!campaignId)
            return;
        const res = await apiCall(`/api/marketing_automation/campaigns/${campaignId}/test-send`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stepId: selectedStep?.type === 'send_email' ? selectedStep.id : undefined }),
        });
        if (!res.ok) {
            flash(res.result?.error ?? 'Test send failed (configure an email channel first)', 'error');
            return;
        }
        flash(`Test email sent to your address (${res.result?.subject ?? ''})`, 'success');
    }
    async function handleRunPreview() {
        if (!campaignId || !previewSubjectId.trim())
            return;
        setPreviewLoading(true);
        const res = await apiCall(`/api/marketing_automation/campaigns/${campaignId}/test-dispatch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subjectEntityId: previewSubjectId.trim() }),
        });
        setPreviewLoading(false);
        if (!res.ok || !res.result) {
            flash('Preview failed — ensure a valid customer UUID is provided', 'error');
            return;
        }
        setPreviewResult(res.result);
    }
    if (loading) {
        return (_jsx(Page, { children: _jsx(PageBody, { children: _jsx(LoadingMessage, { label: t('common.loading', 'Loading campaign...') }) }) }));
    }
    if (error) {
        return (_jsx(Page, { children: _jsx(PageBody, { children: _jsx(ErrorMessage, { label: error }) }) }));
    }
    const canvasWidth = Math.max(760, ...graph.nodes.map((n) => n.x + 260));
    const canvasHeight = Math.max(480, ...graph.nodes.map((n) => n.y + 120));
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, {}), _jsxs("div", { className: "flex flex-wrap items-center justify-between gap-3 mb-5", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-3 min-w-0", children: [_jsxs(Link, { href: "/backend/marketing", className: "text-sm text-muted-foreground hover:underline", children: ["\u2190 ", t('marketing_automation.nav.campaigns', 'Campaigns')] }), _jsx(Input, { value: name, onChange: (e) => setName(e.target.value), className: "w-72 font-semibold", "aria-label": "Campaign name" }), _jsx(Badge, { variant: isEnabled ? 'default' : 'secondary', children: isEnabled ? 'Enabled' : 'Draft' }), waitingRuns > 0 ? (_jsxs("span", { className: "text-xs text-muted-foreground", children: [waitingRuns, " waiting runs"] })) : null] }), _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(Button, { variant: "outline", size: "sm", onClick: handleTestSend, children: "Test send to me" }), _jsx(Button, { variant: "outline", size: "sm", onClick: handleToggleEnabled, children: isEnabled ? 'Disable' : 'Publish / Enable' }), _jsx(Button, { size: "sm", disabled: saving, onClick: handleSave, children: saving ? 'Saving...' : 'Save journey' })] })] }), validationIssues.length > 0 ? (_jsxs("div", { className: "rounded-lg border border-destructive/50 bg-destructive/10 p-3 mb-4 text-sm", children: [_jsx("div", { className: "font-medium mb-1", children: "Save-time validation issues:" }), _jsx("ul", { className: "list-disc pl-5 space-y-0.5 text-xs", children: validationIssues.map((issue, idx) => (_jsxs("li", { children: [issue.code, issue.detail ? ` (${issue.detail})` : ''] }, `${issue.code}-${idx}`))) })] })) : null, _jsx("div", { className: "flex items-center gap-2 border-b border-border pb-3 mb-5", children: [
                        ['builder', 'Journey Canvas'],
                        ['preview', 'Journey Preview'],
                        ['analytics', 'Analytics & A/B Results'],
                    ].map(([key, label]) => (_jsx(Button, { size: "sm", variant: tab === key ? 'default' : 'outline', onClick: () => setTab(key), children: label }, key))) }), tab === 'builder' ? (_jsxs("div", { className: "grid gap-4 lg:grid-cols-[240px_1fr_320px]", children: [_jsxs("aside", { className: "rounded-lg border border-border bg-card p-4 space-y-4", children: [_jsxs("div", { children: [_jsx("h3", { className: "text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2", children: "Add Trigger" }), _jsxs("div", { className: "space-y-1.5", children: [(palette?.triggers ?? []).slice(0, 6).map((tr) => (_jsxs("button", { type: "button", onClick: () => {
                                                        if (!triggers.some((existing) => existing.kind === 'event' && existing.eventId === tr.eventId)) {
                                                            setTriggers((prev) => [...prev, { kind: 'event', eventId: tr.eventId }]);
                                                        }
                                                    }, className: "w-full rounded border border-border px-2.5 py-1.5 text-left text-xs hover:bg-muted", children: ["+ ", tr.eventId] }, tr.eventId))), _jsx("button", { type: "button", onClick: () => setTriggers((prev) => [
                                                        ...prev,
                                                        { kind: 'schedule', scheduleValue: '1d', sweepSource: 'customers' },
                                                    ]), className: "w-full rounded border border-dashed border-border px-2.5 py-1.5 text-left text-xs hover:bg-muted", children: "+ Scheduled sweep (1d)" })] })] }), _jsxs("div", { children: [_jsx("h3", { className: "text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2", children: "Add Step" }), _jsx("div", { className: "grid grid-cols-1 gap-1.5", children: (palette?.steps ?? []).map((st) => (_jsxs("button", { type: "button", onClick: () => {
                                                    const created = createDefaultStep(st.type);
                                                    setDefinition((prev) => ({ ...prev, steps: [...prev.steps, created] }));
                                                    setSelectedNodeId(created.id);
                                                }, className: "w-full rounded border border-border px-2.5 py-1.5 text-left text-xs hover:bg-muted", children: ["+ ", st.type] }, st.type))) })] })] }), _jsx("div", { className: "rounded-lg border border-border bg-muted/20 overflow-auto p-4 min-h-[520px]", children: _jsxs("div", { className: "relative", style: { width: canvasWidth, height: canvasHeight }, children: [_jsx("svg", { className: "absolute inset-0 pointer-events-none", width: canvasWidth, height: canvasHeight, children: graph.edges.map((edge) => {
                                            const src = graph.nodes.find((n) => n.id === edge.source);
                                            const dst = graph.nodes.find((n) => n.id === edge.target);
                                            if (!src || !dst)
                                                return null;
                                            const x1 = src.x + 110;
                                            const y1 = src.y + 56;
                                            const x2 = dst.x + 110;
                                            const y2 = dst.y;
                                            return (_jsxs("g", { children: [_jsx("path", { d: `M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`, fill: "none", stroke: "currentColor", className: "text-border", strokeWidth: 2 }), edge.label ? (_jsx("text", { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 4, textAnchor: "middle", className: "fill-muted-foreground text-[10px]", children: edge.label })) : null] }, edge.id));
                                        }) }), graph.nodes.map((node) => {
                                        const isSelected = selectedNodeId === node.id;
                                        return (_jsxs("button", { type: "button", onClick: () => setSelectedNodeId(node.id), style: { left: node.x, top: node.y, width: 220 }, className: `absolute rounded-lg border p-3 text-left shadow-xs transition-colors ${isSelected
                                                ? 'border-primary bg-card ring-2 ring-primary/30'
                                                : 'border-border bg-card hover:border-foreground/40'}`, children: [_jsx("div", { className: "flex items-center justify-between gap-2", children: _jsx("span", { className: "text-[10px] font-semibold uppercase tracking-wider text-muted-foreground", children: node.kind === 'step' ? node.stepType : node.kind }) }), _jsx("div", { className: "mt-0.5 text-xs font-medium truncate", children: node.label })] }, node.id));
                                    })] }) }), _jsx("aside", { className: "rounded-lg border border-border bg-card p-4 space-y-4", children: selectedStep ? (_jsxs("div", { className: "space-y-3", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("h3", { className: "text-sm font-semibold", children: ["Step: ", selectedStep.type] }), _jsxs("div", { className: "flex items-center gap-1", children: [_jsx(Button, { size: "sm", variant: "ghost", onClick: () => setDefinition((prev) => ({ ...prev, steps: moveStepInTree(prev.steps, selectedStep.id, 'up') })), children: "\u2191" }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => setDefinition((prev) => ({ ...prev, steps: moveStepInTree(prev.steps, selectedStep.id, 'down') })), children: "\u2193" }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => {
                                                            setDefinition((prev) => ({ ...prev, steps: removeStepFromTree(prev.steps, selectedStep.id) }));
                                                            setSelectedNodeId(null);
                                                        }, children: "\u2715" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Label" }), _jsx(Input, { value: selectedStep.label ?? '', onChange: (e) => setDefinition((prev) => ({
                                                    ...prev,
                                                    steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({ ...s, label: e.target.value })),
                                                })) })] }), selectedStep.type === 'send_email' ? (_jsxs(_Fragment, { children: [_jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Subject" }), _jsx(Input, { value: String(selectedStep.params.subject ?? ''), onChange: (e) => setDefinition((prev) => ({
                                                            ...prev,
                                                            steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                                                ...s,
                                                                params: { ...s.params, subject: e.target.value },
                                                            })),
                                                        })) })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "HTML Body" }), _jsx(Textarea, { rows: 5, value: String(selectedStep.params.html ?? ''), onChange: (e) => setDefinition((prev) => ({
                                                            ...prev,
                                                            steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                                                ...s,
                                                                params: { ...s.params, html: e.target.value },
                                                            })),
                                                        })) })] })] })) : null, selectedStep.type === 'wait' ? (_jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Duration (minutes)" }), _jsx(Input, { type: "number", value: Number(selectedStep.params.durationMinutes ?? 60), onChange: (e) => setDefinition((prev) => ({
                                                    ...prev,
                                                    steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                                        ...s,
                                                        params: { ...s.params, durationMinutes: Number(e.target.value) },
                                                    })),
                                                })) })] })) : null, selectedStep.type === 'add_points' ? (_jsxs(_Fragment, { children: [_jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Points" }), _jsx(Input, { type: "number", value: Number(selectedStep.params.points ?? 10), onChange: (e) => setDefinition((prev) => ({
                                                            ...prev,
                                                            steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                                                ...s,
                                                                params: { ...s.params, points: Number(e.target.value) },
                                                            })),
                                                        })) })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Reason" }), _jsx(Input, { value: String(selectedStep.params.reason ?? ''), onChange: (e) => setDefinition((prev) => ({
                                                            ...prev,
                                                            steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                                                ...s,
                                                                params: { ...s.params, reason: e.target.value },
                                                            })),
                                                        })) })] })] })) : null, selectedStep.type === 'split' ? (_jsxs("div", { className: "space-y-2", children: [_jsx("div", { className: "text-xs font-medium text-muted-foreground", children: "A/B Split Lanes" }), (selectedStep.params.variants ?? []).map((variant) => (_jsxs("div", { className: "rounded border border-border p-2 space-y-1.5", children: [_jsxs("div", { className: "flex items-center justify-between text-xs font-medium", children: [_jsxs("span", { children: [variant.label || variant.key, " (", variant.weight, "%)"] }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => {
                                                                    const child = createDefaultStep('send_email');
                                                                    setDefinition((prev) => ({
                                                                        ...prev,
                                                                        steps: addStepToVariant(prev.steps, selectedStep.id, variant.key, child),
                                                                    }));
                                                                }, children: "+ Email" })] }), _jsxs("div", { className: "text-[11px] text-muted-foreground", children: [variant.steps.length, " step(s) in lane"] })] }, variant.key)))] })) : null] })) : (_jsxs("div", { className: "space-y-3", children: [_jsx("h3", { className: "text-sm font-semibold", children: "Campaign Send Policy & Triggers" }), _jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Description" }), _jsx(Textarea, { rows: 2, value: description, onChange: (e) => setDescription(e.target.value) })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Re-entry policy" }), _jsxs("select", { className: "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm", value: definition.reentryPolicy ?? 'once', onChange: (e) => setDefinition((prev) => ({
                                                    ...prev,
                                                    reentryPolicy: e.target.value,
                                                })), children: [_jsx("option", { value: "once", children: "Once per customer" }), _jsx("option", { value: "cooldown", children: "Cooldown window" }), _jsx("option", { value: "unlimited", children: "Unlimited" })] })] }), _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Quiet start (h)" }), _jsx(Input, { type: "number", min: 0, max: 23, value: definition.sendPolicy?.quietHoursStart ?? '', onChange: (e) => setDefinition((prev) => ({
                                                            ...prev,
                                                            sendPolicy: {
                                                                ...prev.sendPolicy,
                                                                quietHoursStart: e.target.value === '' ? null : Number(e.target.value),
                                                            },
                                                        })) })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Quiet end (h)" }), _jsx(Input, { type: "number", min: 0, max: 23, value: definition.sendPolicy?.quietHoursEnd ?? '', onChange: (e) => setDefinition((prev) => ({
                                                            ...prev,
                                                            sendPolicy: {
                                                                ...prev.sendPolicy,
                                                                quietHoursEnd: e.target.value === '' ? null : Number(e.target.value),
                                                            },
                                                        })) })] })] }), _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Max / day" }), _jsx(Input, { type: "number", min: 0, value: definition.sendPolicy?.maxMessagesPerDay ?? '', onChange: (e) => setDefinition((prev) => ({
                                                            ...prev,
                                                            sendPolicy: {
                                                                ...prev.sendPolicy,
                                                                maxMessagesPerDay: e.target.value === '' ? null : Number(e.target.value),
                                                            },
                                                        })) })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs font-medium text-muted-foreground", children: "Max / week" }), _jsx(Input, { type: "number", min: 0, value: definition.sendPolicy?.maxMessagesPerWeek ?? '', onChange: (e) => setDefinition((prev) => ({
                                                            ...prev,
                                                            sendPolicy: {
                                                                ...prev.sendPolicy,
                                                                maxMessagesPerWeek: e.target.value === '' ? null : Number(e.target.value),
                                                            },
                                                        })) })] })] }), triggers.length > 0 ? (_jsxs("div", { className: "space-y-1.5 pt-2 border-t border-border", children: [_jsx("div", { className: "text-xs font-medium text-muted-foreground", children: "Active Triggers" }), triggers.map((tr, idx) => (_jsxs("div", { className: "flex items-center justify-between rounded border border-border px-2 py-1 text-xs", children: [_jsx("span", { className: "truncate", children: tr.kind === 'event' ? tr.eventId : `${tr.sweepSource} (${tr.scheduleValue})` }), _jsx("button", { type: "button", className: "text-muted-foreground hover:text-destructive", onClick: () => setTriggers((prev) => prev.filter((_, i) => i !== idx)), children: "\u2715" })] }, idx)))] })) : null] })) })] })) : tab === 'preview' ? (_jsxs("div", { className: "rounded-lg border border-border bg-card p-5 space-y-4", children: [_jsx("h2", { className: "text-base font-semibold", children: "Journey Preview (zero side effects)" }), _jsx("p", { className: "text-sm text-muted-foreground", children: "Runs the real executor with recording effects and a virtual clock across waits, quiet hours, and caps." }), _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(Input, { value: previewSubjectId, onChange: (e) => setPreviewSubjectId(e.target.value), placeholder: "Customer entity UUID", className: "max-w-md" }), _jsx(Button, { disabled: previewLoading || !previewSubjectId.trim(), onClick: handleRunPreview, children: previewLoading ? 'Simulating...' : 'Run journey preview' })] }), previewResult ? (_jsxs("div", { className: "space-y-3 pt-2 border-t border-border", children: [_jsxs("div", { className: "flex flex-wrap gap-3 text-sm", children: [_jsx(Badge, { variant: previewResult.wouldEnter ? 'default' : 'secondary', children: previewResult.wouldEnter ? 'Would enter campaign' : 'Would NOT enter' }), _jsxs("span", { children: ["Customer exists: ", previewResult.subject.exists ? 'Yes' : 'No'] }), _jsxs("span", { children: ["Has email: ", previewResult.subject.hasEmail ? 'Yes' : 'No'] }), _jsxs("span", { children: ["Tags: ", previewResult.subject.tagCount] })] }), _jsx("ol", { className: "space-y-2", children: previewResult.preview.entries.map((entry, idx) => (_jsxs("li", { className: "rounded border border-border p-3 text-xs flex flex-wrap justify-between gap-2", children: [_jsxs("div", { children: [_jsx("span", { className: "font-semibold", children: entry.stepType }), " (", entry.stepId, ") \u2014", ' ', _jsx(Badge, { variant: "outline", children: entry.status }), entry.reason ? _jsx("span", { className: "ml-2 text-muted-foreground", children: entry.reason }) : null] }), _jsxs("div", { className: "text-muted-foreground tabular-nums", children: [new Date(entry.at).toLocaleString(), entry.resumeAt ? ` → resumes ${new Date(entry.resumeAt).toLocaleString()}` : ''] })] }, `${entry.stepId}-${idx}`))) })] })) : null] })) : (_jsx("div", { className: "space-y-4", children: analyticsLoading ? (_jsx(LoadingMessage, { label: "Loading analytics..." })) : analytics ? (_jsxs(_Fragment, { children: [_jsx("div", { className: "grid grid-cols-2 gap-3 sm:grid-cols-4", children: [
                                    ['Runs started', analytics.funnel.runsStarted],
                                    ['Completed', analytics.funnel.runsCompleted],
                                    ['Messages sent', analytics.funnel.messagesSent],
                                    ['Suppressed', analytics.funnel.messagesSuppressed],
                                    ['Unique opens', analytics.funnel.uniqueOpens],
                                    ['Unique clicks', analytics.funnel.uniqueClicks],
                                    ['NPS responses', analytics.nps.responses],
                                    ['NPS score', analytics.nps.nps ?? '—'],
                                ].map(([label, val]) => (_jsxs("div", { className: "rounded-lg border border-border bg-card p-4", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: label }), _jsx("div", { className: "mt-1 text-2xl font-semibold tabular-nums", children: val })] }, String(label)))) }), analytics.splitResults.length > 0 ? (_jsxs("div", { className: "rounded-lg border border-border bg-card p-4 space-y-2", children: [_jsx("h3", { className: "text-sm font-semibold", children: "A/B Split Outcomes" }), analytics.splitResults.map((split) => (_jsxs("div", { className: "space-y-1", children: [_jsxs("div", { className: "text-xs font-medium", children: ["Split ", split.stepId, " \u2014 Winner status: ", _jsx(Badge, { variant: "outline", children: split.winner.status })] }), _jsx("div", { className: "grid gap-2 sm:grid-cols-2", children: split.lanes.map((lane) => (_jsxs("div", { className: "rounded border border-border p-2.5 text-xs", children: [_jsx("div", { className: "font-semibold", children: lane.variantKey }), _jsxs("div", { children: ["Recipients: ", lane.recipients, " \u00B7 Opens: ", lane.uniqueOpens, " \u00B7 Clicks: ", lane.uniqueClicks] })] }, lane.variantKey))) })] }, split.stepId)))] })) : null] })) : null }))] }) }));
}
