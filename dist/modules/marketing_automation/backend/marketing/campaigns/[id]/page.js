"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { ErrorMessage, LoadingMessage } from "@open-mercato/ui/backend/detail";
import { IconButton } from "@open-mercato/ui/primitives/icon-button";
import { ArrowDown, ArrowUp, Redo2, Undo2 } from "lucide-react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { extractOptimisticLockConflict } from "@open-mercato/ui/backend/utils/optimisticLock";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { cn } from "@open-mercato/shared/lib/utils";
import { useMarketingMutation, useLockedMarketingMutation } from "../../../../components/useMarketingMutation.js";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { useUnsavedGuard } from "../../../../components/useUnsavedGuard.js";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { ConditionBuilder } from "@open-mercato/core/modules/business_rules/components/ConditionBuilder";
import { AudienceBuilder } from "../../../../components/AudienceBuilder.js";
import { CustomerPicker } from "../../../../components/CustomerPicker.js";
import { findAudienceField } from "../../../../lib/audience/field-catalog.js";
import { CampaignCanvas } from "../../../../components/CampaignCanvas.js";
import { CampaignTemplateGallery } from "../../../../components/CampaignTemplateGallery.js";
import { RecordRow } from "../../../../components/RecordRow.js";
import { EventSelect } from "@open-mercato/ui/backend/inputs/EventSelect";
import { DurationInput } from "@open-mercato/ui/backend/inputs/DurationInput";
import { IssuePromotionCodeInspector, NotifyStaffPushInspector, SendPortalMessageInspector } from "../../../../components/V060StepInspectors.js";
import { NotifyChannelInspector } from "../../../../components/V100StepInspectors.js";
import { ParamFields } from "../../../../components/ParamFields.js";
import { HttpWebhookInspector, SmsInspector } from "../../../../components/StepSpecialInspectors.js";
import { AUDIENCE_NODE_ID, TRIGGER_ENTRY_NODE_ID, definitionToGraph, autoArrange, triggerNodeId, slotNodeId } from "../../../../lib/canvas/graph-mapping.js";
import { addVariant, appendStep, collectStepIds, duplicateStep, insertStepAt, locateStep, moveStep as moveStepInTree, relocateStep, removeStep, removeVariant, updateStepParams, updateVariant, } from "../../../../lib/canvas/step-tree.js";
import { makeSplitStep, readVariants, SPLIT_STEP_TYPE } from "../../../../lib/engine/split.js";
import { readApiErrorField } from "../../../../components/apiError.js";
import { campaignTabs, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
import { ApprovalStatusBar } from "../../../../components/ApprovalStatusBar.js";
import { BrandSwitcher } from "../../../../components/BrandSwitcher.js";
import { StepQuickAddPopover } from "../../../../components/StepQuickAddPopover.js";
import { useCanvasHistory } from "../../../../components/canvas/useCanvasHistory.js";
import { StepPaletteSidebar } from "../../../../components/canvas/StepPaletteSidebar.js";
import { ExitAndReentryDrawer } from "../../../../components/canvas/ExitAndReentryDrawer.js";
import { EmailStudioModal } from "../../../../components/email/EmailStudioModal.js";
import { PreviewFrame } from "../../../../components/email/PreviewFrame.js";
import { AiReviewBanner } from "../../../../components/ai/AiReviewBanner.js";
import { JourneyVersioningBar } from "../../../../components/JourneyVersioningBar.js";
import { EmailComposer } from "../../../../components/EmailComposer.js";
import { stepSummary } from "../../../../components/nodes.js";
import { validateCampaign } from "../../../../components/validation.js";
import { useLocale } from "@open-mercato/shared/lib/i18n/context";
/** Hours are 0–23; anything else would make a window that never opens or never closes. */
function clampHour(raw, fallback) {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.min(Math.max(parsed, 0), 23);
}
function newStepId() {
    return `step-${Math.random().toString(36).slice(2, 10)}`;
}
/**
 * Short, human summary of an audience expression for the canvas node body.
 *
 * Written through the same catalogue the editor uses, so the node reads "Number of orders at least 1"
 * rather than `orders.count >= 1`. A rule the catalogue does not describe falls back to the raw form —
 * it was authored in the advanced editor and there is nothing truer to show.
 */
function summarizeAudience(audience, t) {
    if (!audience)
        return [];
    const lines = [];
    const walk = (node) => {
        if (!node || typeof node !== 'object')
            return;
        const group = node;
        if (Array.isArray(group.rules)) {
            group.rules.forEach(walk);
            return;
        }
        if (typeof group.field === 'string' && group.field) {
            const field = findAudienceField(group.field);
            const operator = String(group.operator ?? '');
            const value = group.value === null || group.value === undefined ? '' : String(group.value);
            lines.push(field
                ? `${t(field.labelKey, field.path)} ${t(`marketing_automation.audience.operator.${field.kind}.${operator}`, operator)} ${value}`.trim()
                : `${group.field} ${operator} ${JSON.stringify(group.value ?? null)}`);
        }
    };
    walk(audience);
    return lines;
}
/**
 * Maps the server's validation `code` to a localized message.
 *
 * The command answers with a stable code precisely so the author is told what is wrong; collapsing
 * everything into "could not save" is what made the localized validation strings dead weight.
 */
function describeSaveError(error, t) {
    const code = readApiErrorField(error, 'code');
    if (!code)
        return t('marketing_automation.errors.saveFailed', 'Could not save the campaign.');
    const detail = readApiErrorField(error, 'detail') ?? '';
    const message = t(code, code);
    return detail ? `${message} (${detail})` : message;
}
/**
 * A compact heading for one panel in the editor's two side columns.
 *
 * Ten of these repeated the same class string by hand. They stay compact labels rather than becoming
 * `SectionHeader`s — this is a dense editor where a full section heading on every panel would crowd out the
 * canvas — but one component means a change to how a panel is titled is one edit rather than ten.
 */
function PanelLabel({ children, className }) {
    return _jsx("div", { className: cn('text-overline text-muted-foreground', className), children: children });
}
export default function CampaignEditorPage({ params }) {
    const t = useT();
    const locale = useLocale();
    const runMutation = useMarketingMutation('campaigns');
    const runLockedMutation = useLockedMarketingMutation('campaigns');
    const campaignId = typeof params?.id === 'string' ? params.id : '';
    const [loading, setLoading] = React.useState(true);
    const [saving, setSaving] = React.useState(false);
    const [error, setError] = React.useState(null);
    const [dirty, setDirty] = React.useState(false);
    const [origin, setOrigin] = React.useState(null);
    const [reviewedAt, setReviewedAt] = React.useState(null);
    const [studioOpen, setStudioOpen] = React.useState(false);
    const [exitOpen, setExitOpen] = React.useState(false);
    const [name, setName] = React.useState('');
    const [description, setDescription] = React.useState(null);
    const [isEnabled, setIsEnabled] = React.useState(false);
    const [updatedAt, setUpdatedAt] = React.useState('');
    const [triggers, setTriggers] = React.useState([]);
    const [definition, setDefinition] = React.useState({ version: 1, audience: null, steps: [] });
    const history = useCanvasHistory(definition, dirty, (next) => setDefinition(next));
    const [palette, setPalette] = React.useState(null);
    /**
     * Off by default, and remembered for the session only.
     *
     * Persisting it would be a preference nobody set: somebody who opened the advanced editor once to read a
     * rule should not find it waiting for them on the next campaign.
     */
    const [advancedAudience, setAdvancedAudience] = React.useState(false);
    const [estimate, setEstimate] = React.useState(null);
    const [estimating, setEstimating] = React.useState(false);
    const [previewSubject, setPreviewSubject] = React.useState('');
    const [preview, setPreview] = React.useState(null);
    const [previewing, setPreviewing] = React.useState(false);
    const [testSending, setTestSending] = React.useState(false);
    const [selectedNodeId, setSelectedNodeId] = React.useState(null);
    const [activeTriggerId, setActiveTriggerId] = React.useState(null);
    const [paletteOpen, setPaletteOpen] = React.useState(false);
    const [pendingInsert, setPendingInsert] = React.useState(null);
    const [composerOpen, setComposerOpen] = React.useState(false);
    const [stepMetrics, setStepMetrics] = React.useState({});
    /**
     * The variant the palette adds to, chosen explicitly.
     *
     * Needed because a new split has EMPTY lanes: deriving the target from the selected step meant there
     * had to be a step inside a lane already, which there never is, so the first step could not be added
     * and A/B was unauthorable from the canvas at all.
     */
    const [laneTarget, setLaneTarget] = React.useState(null);
    React.useEffect(() => {
        if (!campaignId)
            return;
        let cancelled = false;
        void (async () => {
            // Wrapped: `apiCall` resolves for HTTP errors but a network failure or a parse error rejects,
            // and an unhandled rejection here left the page on a spinner forever instead of showing the
            // error state that is right below.
            try {
                const [campaign, paletteResult] = await Promise.all([
                    apiCall(`/api/marketing_automation/campaigns/${campaignId}`),
                    apiCall('/api/marketing_automation/palette'),
                ]);
                if (cancelled)
                    return;
                if (!campaign.ok || !campaign.result) {
                    setError(t('marketing_automation.errors.loadFailed', 'Could not load the campaign.'));
                    return;
                }
                setName(campaign.result.name);
                setDescription(campaign.result.description ?? null);
                setIsEnabled(campaign.result.isEnabled);
                setUpdatedAt(campaign.result.updatedAt);
                setOrigin(campaign.result.origin ?? null);
                setReviewedAt(campaign.result.reviewedAt ?? null);
                setTriggers(campaign.result.triggers ?? []);
                setDefinition(campaign.result.definition);
                /**
                 * A palette that failed to load is REPORTED, not shrugged off.
                 *
                 * `apiCall` resolves a non-ok response rather than throwing, so the catch below never saw a 400 from
                 * `organizationScopeRequiredResponse` or a 403 — and with `palette === null` the editor renders three
                 * headings over three empty boxes. The author gets a canvas they cannot add anything to, and nothing
                 * tells them why. The campaign's own load failure was handled ten lines up; this one was not.
                 */
                if (paletteResult.ok && paletteResult.result) {
                    setPalette(paletteResult.result);
                }
                else if (!cancelled) {
                    setError(t('marketing_automation.errors.paletteLoadFailed', 'Could not load the step and trigger palette, so this campaign cannot be edited right now.'));
                }
            }
            catch {
                if (!cancelled)
                    setError(t('marketing_automation.errors.loadFailed', 'Could not load the campaign.'));
            }
            finally {
                if (!cancelled)
                    setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [campaignId, t]);
    React.useEffect(() => {
        // Selecting something else means the author has moved on; a stale lane target would silently send
        // the next palette click into a variant they are no longer looking at.
        if (!selectedNodeId || !laneTarget)
            return;
        if (selectedNodeId !== laneTarget.splitId)
            setLaneTarget(null);
    }, [selectedNodeId, laneTarget]);
    const graph = React.useMemo(() => definitionToGraph(definition, triggers), [definition, triggers]);
    const issues = React.useMemo(() => validateCampaign({
        triggers,
        steps: definition.steps,
        stepsMeta: palette?.steps,
        blockKeys: (palette?.contentBlocks ?? []).map((block) => block.key),
        blockHtml: Object.fromEntries((palette?.contentBlocks ?? [])
            .filter((block) => typeof block.html === 'string')
            .map((block) => [block.key, block.html])),
        unavailableEventIds: (palette?.triggers ?? []).filter((item) => item.available === false).map((item) => item.eventId),
    }), [triggers, definition.steps, palette]);
    const nodes = React.useMemo(() => graph.nodes.map((node) => {
        if (node.type === 'audience') {
            return {
                id: node.id,
                type: 'audience',
                position: node.position,
                data: {
                    isEveryone: node.data.isEveryone,
                    summary: summarizeAudience(definition.audience, t),
                    logic: definition.audience?.operator ?? null,
                    estimate,
                },
            };
        }
        if (node.type === 'triggerEntry') {
            const lines = node.data.triggers.map((trigger) => {
                if (trigger.kind === 'event') {
                    const entry = palette?.triggers.find((item) => item.eventId === trigger.eventId);
                    return t(entry?.labelKey ?? `marketing_automation.trigger.${trigger.eventId}.label`, trigger.eventId);
                }
                const source = palette?.sweepSources.find((item) => item.id === (trigger.sweepSource ?? 'customers'));
                return t(source?.labelKey ?? 'marketing_automation.trigger.schedule.label', 'On a schedule');
            });
            return { id: node.id, type: 'triggerEntry', position: node.position, data: { triggers: node.data.triggers, lines } };
        }
        if (node.type === 'merge' || node.type === 'slot') {
            return { id: node.id, type: node.type, position: node.position, data: node.data };
        }
        const stepEntry = palette?.steps.find((item) => item.type === node.data.step.type);
        const laneKey = node.data.lane?.laneKey;
        const branchLabel = laneKey === 'yes' || laneKey === 'no' || laneKey === 'matched' || laneKey === 'timeout'
            ? t(laneKey === 'yes' ? 'marketing_automation.canvas.branch.yes'
                : laneKey === 'no' ? 'marketing_automation.canvas.branch.no'
                    : laneKey === 'matched' ? 'marketing_automation.canvas.branch.occurred'
                        : 'marketing_automation.canvas.branch.elapsed', laneKey === 'yes' ? 'Yes' : laneKey === 'no' ? 'No' : laneKey === 'matched' ? 'Event occurred' : 'Time elapsed')
            : null;
        const laneName = branchLabel ?? (node.data.lane
            ? t('marketing_automation.canvas.variant.letter', 'Variant {letter}')
                .replace('{letter}', node.data.lane.laneKey.toUpperCase())
            : null);
        const shared = {
            step: node.data.step,
            index: node.data.index,
            labelKey: stepEntry?.labelKey,
            laneName,
            summary: stepSummary(node.data.step, locale),
            issues: issues.filter((issue) => issue.nodeId === node.data.step.id),
            metric: stepMetrics[node.data.step.id] ?? null,
        };
        if (node.type === 'split') {
            return { id: node.id, type: 'split', position: node.position, data: { ...shared, variants: node.data.variants } };
        }
        return { id: node.id, type: 'step', position: node.position, data: shared };
    }), [graph.nodes, definition.audience, palette, estimate, t, locale, issues, stepMetrics]);
    const edges = React.useMemo(() => graph.edges.map((edge) => ({
        ...edge,
        type: 'insertable',
        deletable: false,
        focusable: false,
        data: { ...edge.data, terminal: edge.target === slotNodeId(null) },
    })), [graph.edges]);
    /**
     * Asks the server how many customers the audience ON SCREEN reaches.
     *
     * Explicit rather than automatic: it runs aggregate queries over orders and tags, which is not
     * something to fire on every keystroke in the condition builder.
     */
    const runEstimate = async () => {
        setEstimating(true);
        try {
            const response = await apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/audience-estimate`, {
                method: 'POST',
                body: JSON.stringify({ audience: definition.audience }),
                headers: { 'content-type': 'application/json' },
            });
            setEstimate(response.result ?? null);
        }
        catch (estimateError) {
            flash(describeSaveError(estimateError, t), 'error');
        }
        finally {
            setEstimating(false);
        }
    };
    /**
     * Asks the server what one named customer would receive, and when.
     *
     * The server drives the real engine for this, so the answer includes every gate — a message the
     * frequency cap would drop shows as skipped, and quiet hours move the timestamp. That is the only
     * version of this feature worth having: a hand-written explanation would drift from the engine, and an
     * author trusts a preview exactly where they cannot check it themselves.
     */
    const runPreview = async () => {
        const subjectEntityId = previewSubject.trim();
        if (!subjectEntityId)
            return;
        setPreviewing(true);
        try {
            const response = await apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/preview`, {
                method: 'POST',
                body: JSON.stringify({ subjectEntityId }),
                headers: { 'content-type': 'application/json' },
            });
            setPreview(response.result ?? null);
        }
        catch (previewError) {
            flash(describeSaveError(previewError, t), 'error');
        }
        finally {
            setPreviewing(false);
        }
    };
    /**
     * Sends one real message for this step, to the author's own address.
     *
     * The endpoint takes the recipient from the session and refuses to accept one from the request, so
     * there is nothing to pass here — which is the point: an editor that can send to an arbitrary address
     * is a spam relay.
     */
    const sendTest = async (stepId) => {
        setTestSending(true);
        try {
            /**
             * Guarded, even though it writes no record.
             *
             * It sends a real email, which is the act this module treats as the most consequential one it has, and
             * the rule in AGENTS.md is about the method rather than about what the endpoint happens to touch. A
             * record-lock dialog has nothing to say here; an approval hook the platform adds later does.
             */
            const response = await runMutation(() => apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/test-send`, {
                method: 'POST',
                body: JSON.stringify({ stepId }),
                headers: { 'content-type': 'application/json' },
            }));
            flash(t('marketing_automation.testSend.sent', 'Sent to {address}.').replace('{address}', response.result?.to ?? ''), 'success');
        }
        catch (sendError) {
            flash(describeSaveError(sendError, t), 'error');
        }
        finally {
            setTestSending(false);
        }
    };
    const [galleryOpen, setGalleryOpen] = React.useState(false);
    /**
     * Load a ready campaign onto the canvas as an UNSAVED draft.
     *
     * Deliberately not a create-and-navigate like the campaign list's version: the author is already in the
     * editor, so the template becomes the thing in front of them, to rename, rewrite and save — or to abandon by
     * leaving. It is only offered while the canvas is empty, so picking one can never destroy authored work.
     */
    const applyTemplate = React.useCallback((template) => {
        const document = template.document;
        if (!document?.definition)
            return;
        setDefinition(document.definition);
        setTriggers(Array.isArray(document.triggers) ? document.triggers : []);
        if (document.name)
            setName(document.name);
        setSelectedNodeId(null);
        setDirty(true);
        setGalleryOpen(false);
        flash(t('marketing_automation.templates.loadedIntoEditor', 'Loaded onto the canvas. Nothing is saved until you press Save.'), 'success');
    }, [t]);
    const mutate = React.useCallback((next) => {
        if (next.definition)
            setDefinition(next.definition);
        if (next.triggers)
            setTriggers(next.triggers);
        setDirty(true);
    }, []);
    const selectedLocation = selectedNodeId ? locateStep(definition.steps, selectedNodeId) : null;
    /**
     * Where a new step goes: into the variant the selection sits in, otherwise at the end of the
     * top-level chain. Without this the palette could only ever append to the trunk, and a variant
     * would be limited to whatever it was created with.
     */
    // An explicit choice wins; otherwise a step selected inside a lane implies that lane.
    const addTarget = laneTarget ?? selectedLocation?.lane ?? null;
    const placeStep = (type, target) => {
        const step = type === SPLIT_STEP_TYPE
            ? makeSplitStep(newStepId())
            : {
                id: newStepId(),
                type,
                params: type === 'wait'
                    ? { minutes: 60 }
                    : type === 'if_else'
                        ? { condition: { operator: 'AND', rules: [{ field: 'orders.count', operator: '>=', value: 1 }] }, yesSteps: [], noSteps: [] }
                        : type === 'wait_for_event'
                            ? { eventId: 'marketing_automation.email.opened', timeoutValue: 1, timeoutUnit: 'days', matchedSteps: [], timeoutSteps: [] }
                            : {},
            };
        const steps = target
            ? insertStepAt(definition.steps, step, target)
            : appendStep(definition.steps, step, addTarget);
        mutate({ definition: { ...definition, steps } });
        setPendingInsert(null);
        setPaletteOpen(false);
        setSelectedNodeId(step.id);
    };
    const addStep = (type) => placeStep(type, null);
    React.useEffect(() => {
        const onInsert = (event) => {
            const detail = event.detail;
            if (!detail)
                return;
            if (detail.moveStepId) {
                if (detail.moveStepId === detail.afterStepId)
                    return;
                mutate({ definition: { ...definition, steps: relocateStep(definition.steps, detail.moveStepId, detail) } });
                return;
            }
            if (detail.stepType) {
                placeStep(detail.stepType, detail);
                return;
            }
            setPendingInsert(detail);
        };
        const onDuplicate = (event) => {
            const id = event.detail;
            if (typeof id === 'string')
                duplicateSelected(id);
        };
        const onKey = (event) => {
            if (!event.altKey || !selectedNodeId)
                return;
            const target = event.target;
            if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'))
                return;
            if (event.key === 'ArrowUp') {
                event.preventDefault();
                moveStep(selectedNodeId, -1);
            }
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                moveStep(selectedNodeId, 1);
            }
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('marketing-canvas-insert', onInsert);
        window.addEventListener('marketing-canvas-duplicate', onDuplicate);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('marketing-canvas-insert', onInsert);
            window.removeEventListener('marketing-canvas-duplicate', onDuplicate);
        };
    });
    const duplicateSelected = (stepId) => {
        const result = duplicateStep(definition.steps, stepId);
        if (!result.copyId)
            return;
        mutate({ definition: { ...definition, steps: result.steps } });
        setSelectedNodeId(result.copyId);
    };
    const addTrigger = (eventId) => {
        if (triggers.some((trigger) => trigger.kind === 'event' && trigger.eventId === eventId))
            return;
        mutate({ triggers: [...triggers, { kind: 'event', eventId }] });
    };
    /**
     * Adds a periodic trigger.
     *
     * Nothing HAPPENS to make a customer dormant and nothing happens when an order is old enough to
     * review, so those campaigns have no event to react to — only a question to ask on a schedule. This
     * is the only way to author one, and until it existed every periodic campaign was API-only.
     */
    const addScheduleTrigger = (source) => {
        const next = {
            kind: 'schedule',
            scheduleValue: '1d',
            // Once ever by default: a sweep's audience usually STAYS true ("has not ordered in 90 days"),
            // so an unlimited default would re-enrol the same customer on every tick.
            reentryAfterDays: null,
            sweepSource: source.id,
            sweepParams: source.defaultWithinDays !== null ? { withinDays: source.defaultWithinDays } : {},
        };
        if (triggers.some((trigger) => triggerNodeId(trigger) === triggerNodeId(next)))
            return;
        mutate({ triggers: [...triggers, next] });
        setSelectedNodeId(TRIGGER_ENTRY_NODE_ID);
        setActiveTriggerId(triggerNodeId(next));
    };
    const updateScheduleTrigger = (nodeId, patch) => {
        /**
         * Found by POSITION, not by a predicate over the result.
         *
         * A schedule's node id is derived from its source and interval, so editing either CHANGES the id, and the
         * selection has to follow it — otherwise one keystroke in the interval field unmounts the panel being
         * typed into and leaves a Remove button pointing at an id that no longer exists. Identifying the edited
         * trigger by searching for "a schedule whose id differs from the old one" found the FIRST such trigger,
         * which in a campaign with two schedules is usually the other one: editing either moved the selection to
         * its sibling.
         */
        const index = triggers.findIndex((trigger) => trigger.kind === 'schedule' && triggerNodeId(trigger) === nodeId);
        if (index === -1)
            return;
        const next = triggers.map((trigger, at) => (
        // Narrowed by the search above; `at === index` is a schedule trigger.
        at === index && trigger.kind === 'schedule' ? { ...trigger, ...patch } : trigger));
        mutate({ triggers: next });
        const movedId = triggerNodeId(next[index]);
        if (movedId !== nodeId)
            setActiveTriggerId(movedId);
    };
    const withSteps = (steps) => mutate({ definition: { ...definition, steps } });
    /**
     * Send rules apply to the whole campaign rather than to a step, so they are edited here rather than
     * on a node. They were implemented, tested and unauthorable before this panel existed — a guard
     * nobody can switch on is a guard nobody has.
     */
    const updateSendPolicy = (patch) => {
        mutate({ definition: { ...definition, sendPolicy: { ...(definition.sendPolicy ?? {}), ...patch } } });
    };
    const updateStep = (stepId, params) => {
        withSteps(updateStepParams(definition.steps, stepId, params));
    };
    const moveStep = (stepId, delta) => {
        withSteps(moveStepInTree(definition.steps, stepId, delta));
    };
    const removeNode = (nodeId) => {
        if (locateStep(definition.steps, nodeId)) {
            withSteps(removeStep(definition.steps, nodeId));
        }
        else {
            // Uses the same id function the graph does, so a node and its trigger can never disagree.
            mutate({ triggers: triggers.filter((trigger) => triggerNodeId(trigger) !== nodeId) });
        }
        setSelectedNodeId(null);
    };
    const onPositionsChange = React.useCallback((nodePositions) => {
        setDefinition((current) => {
            // Only positions of nodes that still exist are kept. Writing the raw map back let a deleted
            // step's coordinates survive every subsequent save and grow the jsonb without bound.
            const live = new Set([AUDIENCE_NODE_ID, TRIGGER_ENTRY_NODE_ID, ...collectStepIds(current.steps)]);
            const pruned = {};
            for (const [nodeId, position] of Object.entries(nodePositions)) {
                if (live.has(nodeId) || nodeId.startsWith('merge:') || nodeId.startsWith('slot:'))
                    pruned[nodeId] = position;
            }
            return { ...current, canvas: { ...current.canvas, layout: 'dagre', nodePositions: pruned } };
        });
        setDirty(true);
    }, []);
    /**
     * How many people this is about to start messaging, asked at the moment somebody publishes.
     *
     * The audience estimate has existed since Phase 2 and lived behind a button in the audience panel, which is
     * not where the decision is made — publishing is. "This will start the journey for 12,400 people" is the one
     * fact an operator wants before that click, and it was two panels away from it.
     *
     * Counted in PEOPLE, with the number of sending steps beside it rather than multiplied into a message count:
     * the gates decide how many messages each person actually gets, so a product of the two would be a confident
     * number that is wrong in the direction that matters.
     */
    /**
     * How many messages ONE person can receive from this journey.
     *
     * A step's channel comes from the palette, which is the server's own registry — so a channel added by another
     * module counts without this screen knowing its name. Recursing into `readVariants` because a split lane's steps
     * are steps, the rule every walk in this module obeys.
     *
     * A split takes the LARGEST lane rather than the sum: a subject walks one lane, so adding them together would
     * report a number nobody can receive. That is the same per-person-versus-total confusion the A/B rates and the
     * funnel both refuse, applied to the figure an operator reads just before publishing.
     */
    const countSendingSteps = React.useCallback((steps) => {
        let total = 0;
        for (const step of steps) {
            if (palette?.steps.find((item) => item.type === step.type)?.channel)
                total += 1;
            if (step.type === SPLIT_STEP_TYPE) {
                const lanes = readVariants(step).map((variant) => countSendingSteps(variant.steps));
                total += lanes.length > 0 ? Math.max(...lanes) : 0;
            }
        }
        return total;
    }, [palette]);
    const confirmPublish = async () => {
        let estimated = null;
        try {
            const response = await apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/audience-estimate`, {
                method: 'POST',
                body: JSON.stringify({ audience: definition.audience }),
                headers: { 'content-type': 'application/json' },
            });
            estimated = response.result ?? null;
        }
        catch {
            // An estimate that cannot be produced must not block publishing: the dialog then asks without a number
            // rather than refusing, because the author may know perfectly well what they are enabling.
            estimated = null;
        }
        const sendingSteps = countSendingSteps(definition.steps);
        /**
         * Which kind of campaign this is, because the same number means two different things.
         *
         * A scheduled campaign's next sweep starts the journey for everybody who matches; an event-triggered one
         * messages nobody until the event happens, and the count is the pool that would qualify when it does.
         */
        const scheduled = triggers.some((trigger) => trigger.kind === 'schedule');
        const people = estimated
            ? (estimated.qualifier === 'exact'
                ? String(estimated.count)
                : t('marketing_automation.publish.atMost', 'at most {count}').replace('{count}', String(estimated.count)))
            : t('marketing_automation.publish.unknownCount', 'an unknown number of');
        return confirm({
            title: t('marketing_automation.publish.title', 'Publish this campaign?'),
            text: [
                scheduled
                    ? t('marketing_automation.publish.scheduled', 'The next scheduled pass will start this journey for {people} people.')
                        .replace('{people}', people)
                    : t('marketing_automation.publish.event', 'Nobody is messaged until the trigger fires. {people} people currently match this audience.')
                        .replace('{people}', people),
                estimated?.unrecordedEmailConsent
                    ? t('marketing_automation.publish.unrecorded', '{count} matching people have no recorded email consent.')
                        .replace('{count}', String(estimated.unrecordedEmailConsent.count))
                        + (estimated.unrecordedConsentAllowsSending
                            ? ` ${t('marketing_automation.publish.unrecordedAllows', 'The current setting still allows sending to them.')}`
                            : ` ${t('marketing_automation.publish.unrecordedBlocks', 'Strict opt-in is on, so they will not be emailed.')}`)
                    : '',
                sendingSteps > 0
                    ? t('marketing_automation.publish.steps', 'Each of them can receive up to {count} messages, subject to consent, quiet hours and the frequency cap.')
                        .replace('{count}', String(sendingSteps))
                    : t('marketing_automation.publish.noSendingSteps', 'This campaign has no sending step, so it will change data without messaging anybody.'),
            ].join(' '),
        });
    };
    const toggleEnabled = async () => {
        // Only on the way IN. Switching a campaign off needs no warning about volume; it is the safe direction.
        if (!isEnabled && !(await confirmPublish()))
            return;
        setSaving(true);
        try {
            const response = await runLockedMutation({ optimisticLockUpdatedAt: updatedAt }, () => apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/enabled`, {
                method: 'PUT',
                body: JSON.stringify({ updatedAt, isEnabled: !isEnabled }),
                headers: { 'content-type': 'application/json' },
            }));
            const next = response.result;
            if (next) {
                setIsEnabled(next.isEnabled);
                setUpdatedAt(next.updatedAt);
            }
        }
        catch (toggleError) {
            if (!extractOptimisticLockConflict(toggleError)) {
                flash(describeSaveError(toggleError, t), 'error');
            }
            else {
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
            }
        }
        finally {
            setSaving(false);
        }
    };
    const save = async () => {
        setSaving(true);
        try {
            // The expected version travels as the platform's extension header, which is what the
            // command guard reads and what makes a conflict surface through the shared conflict bar.
            const response = await runLockedMutation({ optimisticLockUpdatedAt: updatedAt }, () => apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/save-graph`, {
                method: 'PUT',
                body: JSON.stringify({ updatedAt, name, description, triggers, definition }),
                headers: { 'content-type': 'application/json' },
            }));
            const saved = response.result;
            setUpdatedAt(saved?.updatedAt ?? updatedAt);
            setDirty(false);
            // A sentence, not the button's own label: the toast that confirmed a save said "Save".
            flash(t('marketing_automation.campaign.saved', 'Campaign saved.'), 'success');
            if ((saved?.waitingRuns ?? 0) > 0) {
                // Editing a campaign changes what customers mid-journey receive next, which is worth
                // saying out loud rather than discovering later.
                flash(t('marketing_automation.confirm.droppedPendingResumes', '{count} customers are currently waiting in this campaign.')
                    .replace('{count}', String(saved?.waitingRuns ?? 0)), 'info');
            }
        }
        catch (saveError) {
            // One conflict surface for the whole app: this renders the shared bar (or defers to a merge
            // dialog when one is registered) and only falls through for non-conflict failures.
            if (!extractOptimisticLockConflict(saveError)) {
                flash(describeSaveError(saveError, t), 'error');
            }
            else {
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
            }
        }
        finally {
            setSaving(false);
        }
    };
    /**
     * Everything below is a HOOK, so it must sit above the early returns.
     *
     * These were added after them, which is a hook-order violation: the first render bails at `if (loading)`
     * having called fewer hooks, and the render right after `setLoading(false)` calls six more — React then
     * throws "Rendered more hooks than during the previous render" and the editor never opens at all.
     */
    /**
     * An AI draft for the selected message.
     *
     * Held in state and APPLIED on request rather than written straight into the step: the draft is a
     * suggestion, and an author who did not like it should not have to undo a save. Nothing here saves — the
     * campaign is saved by the same button as every other edit.
     */
    const [draft, setDraft] = React.useState(null);
    const [drafting, setDrafting] = React.useState(false);
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    /**
     * An authored graph is minutes of work held only in this component's state.
     *
     * Until this guard existed, clicking the breadcrumb threw all of it away without a word — triggers, steps, the
     * audience expression, the canvas layout. `CrudForm` has protected against this for a long time; the editor is
     * not a `CrudForm`, so the module carries its own version.
     */
    useUnsavedGuard(dirty, async () => confirm({
        title: t('marketing_automation.canvas.leaveTitle', 'Leave without saving?'),
        text: t('marketing_automation.canvas.leaveText', 'This campaign has changes that have not been saved. Leaving now loses them.'),
        variant: 'destructive',
    }));
    const [rendered, setRendered] = React.useState(null);
    const [rendering, setRendering] = React.useState(false);
    /**
     * Shows the author their own message with the placeholders filled in.
     *
     * Until this existed the only way to see that was to test send it to yourself and go and look at your inbox —
     * for the one thing an author most wants to check before publishing. It goes through the same `renderEmail` a
     * real send uses, so what is shown is what would be delivered rather than a second rendering that could drift.
     */
    const requestRender = async (stepId) => {
        setRendering(true);
        try {
            const response = await apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/render`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                // The same customer the journey preview is pointed at, when one is chosen.
                // The same customer the journey preview is pointed at, when the author has named one.
                body: JSON.stringify({ stepId, subjectEntityId: previewSubject.trim() || null }),
            });
            if (response.result)
                setRendered(response.result);
        }
        catch {
            flash(t('marketing_automation.render.failed', 'That message could not be rendered.'), 'error');
        }
        finally {
            setRendering(false);
        }
    };
    const [brief, setBrief] = React.useState('');
    /**
     * The campaign's saved versions, loaded on demand.
     *
     * Not fetched with the campaign: most editing sessions never ask for history, and a list of thirty
     * entries is not worth adding to the first paint of every campaign that is opened.
     */
    const [revisions, setRevisions] = React.useState(null);
    const [restoring, setRestoring] = React.useState(false);
    const loadRevisions = React.useCallback(async () => {
        try {
            const result = await apiCall(`/api/marketing_automation/campaigns/${campaignId}/revisions`);
            setRevisions(result.ok && Array.isArray(result.result?.items) ? result.result.items : []);
        }
        catch {
            setRevisions([]);
        }
    }, [campaignId]);
    if (loading) {
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(LoadingMessage, { label: t('marketing_automation.canvas.loading', 'Loading the campaign…') }) }) });
    }
    if (error) {
        // A failure rendered in muted body colour reads as "nothing here" rather than "this broke".
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(ErrorMessage, { label: error }) }) });
    }
    const selectedStep = selectedLocation?.step ?? null;
    const selectedStepMeta = selectedStep ? palette?.steps.find((item) => item.type === selectedStep.type) ?? null : null;
    const selectedSplit = selectedStep && selectedStep.type === SPLIT_STEP_TYPE ? selectedStep : null;
    const audienceSelected = selectedNodeId === AUDIENCE_NODE_ID;
    const requestDraft = async (stepId) => {
        setDrafting(true);
        try {
            const response = await apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/draft-copy`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ brief: brief.trim() || undefined }),
            });
            if (response.result)
                setDraft(response.result);
        }
        catch (error) {
            const code = readApiErrorField(error, 'code');
            flash(code === 'marketing_automation.errors.aiNotConfigured'
                ? t('marketing_automation.errors.aiNotConfigured', 'No AI model is configured for this installation.')
                : t('marketing_automation.errors.aiFailed', 'Could not draft the copy. Try again, or write it yourself.'), 'error');
        }
        finally {
            setDrafting(false);
            void stepId;
        }
    };
    const restoreRevision = async (version) => {
        /**
         * Asked first, because the button is one click away from a list of versions and the page reloads
         * immediately afterwards. Nothing is lost — the restore is an ordinary save, so the current content
         * becomes a version of its own — and the sentence says so, which is the part somebody needs to read
         * before deciding rather than after.
         */
        const confirmed = await confirm({
            text: t('marketing_automation.history.confirmRestore', 'Put version {version} back? What the campaign says now is kept as a version you can return to.').replace('{version}', String(version)),
        });
        if (!confirmed)
            return;
        setRestoring(true);
        try {
            /**
             * The version this screen last read travels with the request.
             *
             * Without it the server compared the campaign against itself and the lock could never fire, so restoring
             * from a history list somebody else had already moved on from silently discarded their work — and
             * `surfaceRecordConflict` below was unreachable code.
             */
            await runMutation(() => apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/revisions/${version}/restore`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ updatedAt }),
            }));
            flash(t('marketing_automation.history.restored', 'Version restored.'), 'success');
            // Reloaded rather than patched in: the restore went through the ordinary save, so the canvas has to
            // come back from the server exactly as it would after somebody else's edit.
            window.location.reload();
        }
        catch (error) {
            if (!extractOptimisticLockConflict(error)) {
                flash(t('marketing_automation.history.restoreFailed', 'Could not restore that version.'), 'error');
            }
            else {
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
            }
        }
        finally {
            setRestoring(false);
        }
    };
    const selectedTrigger = selectedNodeId === TRIGGER_ENTRY_NODE_ID && activeTriggerId
        ? triggers.find((trigger) => triggerNodeId(trigger) === activeTriggerId) ?? null
        : null;
    const selectedScheduleTrigger = selectedTrigger?.kind === 'schedule' ? selectedTrigger : null;
    const selectedSweepSource = selectedScheduleTrigger
        ? palette?.sweepSources.find((source) => source.id === (selectedScheduleTrigger.sweepSource ?? 'customers')) ?? null
        : null;
    return (_jsxs(Page, { children: [_jsxs(PageBody, { children: [_jsx(BrandSwitcher, {}), _jsx(MarketingSubNav, { items: campaignTabs(campaignId) }), _jsx(JourneyVersioningBar, { campaignId: campaignId }), _jsx(ApprovalStatusBar, { resourceType: "campaign", resourceId: campaignId }), _jsx(AiReviewBanner, { kind: "campaign", id: campaignId, origin: origin, reviewedAt: reviewedAt, updatedAt: updatedAt, current: definition, onApproved: () => setReviewedAt(new Date().toISOString()), onDiscarded: () => window.location.reload() }), _jsxs("div", { className: "mb-4 flex flex-wrap items-end gap-3", children: [_jsxs("div", { className: "min-w-64 flex-1 space-y-1", children: [_jsx(Label, { htmlFor: "campaign-name", children: t('marketing_automation.list.columns.name', 'Name') }), _jsx(Input, { id: "campaign-name", value: name, onChange: (event) => { setName(event.target.value); setDirty(true); } })] }), _jsx(Button, { variant: isEnabled ? 'default' : 'outline', disabled: saving || dirty, title: dirty ? t('marketing_automation.canvas.unsavedChanges', 'Unsaved changes') : undefined, onClick: () => void toggleEnabled(), "data-tour": "marketing_automation.journey.publish-controls", children: isEnabled
                                    ? t('marketing_automation.action.disable', 'Disable')
                                    : t('marketing_automation.action.enable', 'Enable') }), _jsx(Button, { variant: "outline", onClick: () => mutate({ definition: { ...definition, canvas: autoArrange(definition, triggers) } }), children: t('marketing_automation.action.autoArrange', 'Auto-arrange') }), _jsx(Button, { variant: "outline", asChild: true, disabled: dirty, children: _jsx("a", { href: dirty ? undefined : `/api/marketing_automation/campaigns/${campaignId}/export`, title: dirty ? t('marketing_automation.canvas.unsavedChanges', 'Unsaved changes') : undefined, children: t('marketing_automation.action.export', 'Export') }) }), _jsx(Button, { variant: "outline", asChild: true, children: _jsx("a", { href: `/backend/marketing/campaigns/${campaignId}/results`, children: t('marketing_automation.results.title', 'Results') }) }), _jsx(Button, { variant: "outline", asChild: true, children: _jsx("a", { href: `/backend/marketing/campaigns/${campaignId}/runs`, children: t('marketing_automation.runs.title', 'Runs') }) }), _jsx(Button, { type: "button", variant: "outline", size: "sm", disabled: !history.canUndo, onClick: () => history.undo(), "aria-label": t('marketing_automation.canvas.undo', 'Undo'), children: _jsx(Undo2, { className: "h-4 w-4" }) }), _jsx(Button, { type: "button", variant: "outline", size: "sm", disabled: !history.canRedo, onClick: () => history.redo(), "aria-label": t('marketing_automation.canvas.redo', 'Redo'), children: _jsx(Redo2, { className: "h-4 w-4" }) }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => setExitOpen(true), children: t('marketing_automation.exit.title', 'Exit and re-entry') }), _jsx(Button, { onClick: save, disabled: saving || !dirty, children: saving ? _jsx(Spinner, {}) : t('marketing_automation.action.save', 'Save') }), dirty ? (_jsx("span", { className: "text-xs text-muted-foreground", children: t('marketing_automation.canvas.unsavedChanges', 'Unsaved changes') })) : null] }), _jsxs("div", { className: "relative", children: [_jsx("div", { className: "absolute left-3 top-3 z-10", children: _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => setPaletteOpen((open) => !open), children: paletteOpen
                                        ? t('marketing_automation.canvas.palette.hide', 'Hide steps')
                                        : t('marketing_automation.canvas.palette.show', '+ Add step') }) }), paletteOpen ? (_jsxs("aside", { className: "absolute left-3 top-12 z-10 max-h-[70vh] w-64 space-y-4 overflow-auto rounded-xl border border-border bg-card/95 p-3 shadow-lg", children: [_jsxs("div", { children: [_jsx(PanelLabel, { className: "mb-2", children: t('marketing_automation.canvas.palette.triggers', 'Triggers') }), _jsx("div", { className: "space-y-1", children: (palette?.triggers ?? []).map((trigger) => (_jsx(Button, { variant: "outline", 
                                                    /**
                                                     * `truncate` on the label, not on the button.
                                                     *
                                                     * `Button` sets `whitespace-nowrap`, so inside a fixed-width column a long name like
                                                     * "Watched product price dropped" simply painted past its own border. Truncating the
                                                     * span keeps the button's shape and the full name stays in the tooltip — which is
                                                     * where a blocked trigger already explains itself.
                                                     */
                                                    className: "w-full justify-start", disabled: !trigger.available, title: trigger.blockedReasonKey
                                                        ? t(trigger.blockedReasonKey, '')
                                                        : t(trigger.labelKey, trigger.eventId), onClick: () => addTrigger(trigger.eventId), children: _jsx("span", { className: "truncate", children: t(trigger.labelKey, trigger.eventId) }) }, trigger.eventId))) })] }), _jsxs("div", { children: [_jsx(PanelLabel, { className: "mb-2", children: t('marketing_automation.canvas.palette.schedules', 'On a schedule') }), _jsx("div", { className: "space-y-1", children: (palette?.sweepSources ?? []).map((source) => (_jsx(Button, { variant: "outline", className: "w-full justify-start", disabled: !source.available, title: source.blockedReasonKey
                                                        ? t(source.blockedReasonKey, '')
                                                        : t(source.labelKey, source.id), onClick: () => addScheduleTrigger(source), children: _jsx("span", { className: "truncate", children: t(source.labelKey, source.id) }) }, source.id))) })] }), _jsxs("div", { children: [_jsx(PanelLabel, { className: "mb-2", children: t('marketing_automation.canvas.palette.steps', 'Steps') }), addTarget ? (_jsx("div", { className: "mb-2 text-xs text-muted-foreground", children: t('marketing_automation.canvas.palette.addsToVariant', 'Adds to variant {key}').replace('{key}', addTarget.laneKey) })) : null, _jsx(StepPaletteSidebar, { steps: palette?.steps ?? [], onInsert: addStep })] })] })) : null, _jsxs("div", { className: "space-y-2", children: [definition.steps.length === 0 ? (_jsxs("div", { className: "flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border p-3", children: [_jsx("div", { className: "flex-1 text-sm text-muted-foreground", children: t('marketing_automation.templates.emptyCanvasHint', 'Start from a ready campaign and edit it, or build one step by step from the palette.') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => setGalleryOpen(true), children: t('marketing_automation.templates.browse', 'Browse ready campaigns') })] })) : null, _jsx(CampaignCanvas, { nodes: nodes, edges: edges, selectedNodeId: selectedNodeId, onSelectNode: (nodeId) => {
                                            setSelectedNodeId(nodeId);
                                            if (nodeId === TRIGGER_ENTRY_NODE_ID && triggers[0])
                                                setActiveTriggerId(triggerNodeId(triggers[0]));
                                        }, onPositionsChange: onPositionsChange, inspectorOpen: true })] }), _jsxs("aside", { className: "absolute inset-y-0 right-0 z-20 w-full space-y-3 overflow-auto border-l border-border bg-card p-4 shadow-xl lg:w-[420px]", children: [audienceSelected ? (_jsxs("div", { className: "space-y-2", children: [_jsx(PanelLabel, { children: t('marketing_automation.canvas.node.audience.title', 'Audience') }), advancedAudience ? (_jsx(ConditionBuilder, { value: definition.audience, onChangeAction: (value) => {
                                                    // The previous number describes the previous audience, so it stops being shown
                                                    // the moment the expression changes rather than lingering as a wrong answer.
                                                    setEstimate(null);
                                                    mutate({ definition: { ...definition, audience: value } });
                                                } })) : (_jsx(AudienceBuilder, { value: definition.audience, fields: palette?.audienceFields ?? [], options: palette?.audienceOptions ?? {}, onChange: (value) => {
                                                    setEstimate(null);
                                                    mutate({ definition: { ...definition, audience: value } });
                                                } })), _jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2", children: [_jsx(Button, { type: "button", variant: "link", size: "sm", className: "h-auto p-0 text-xs text-muted-foreground", onClick: () => setAdvancedAudience((on) => !on), children: advancedAudience
                                                            ? t('marketing_automation.audience.guided', 'Back to the guided editor')
                                                            : t('marketing_automation.audience.advanced', 'Advanced editor') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", disabled: estimating, onClick: () => void runEstimate(), children: estimating ? _jsx(Spinner, {}) : t('marketing_automation.action.estimateAudience', 'Estimate audience') })] }), estimate ? (_jsx("div", { className: "text-xs text-muted-foreground", children: estimate.qualifier === 'exact'
                                                    ? t('marketing_automation.canvas.node.audience.estimateExact', '{count} customers match')
                                                        .replace('{count}', String(estimate.count))
                                                    : t('marketing_automation.canvas.node.audience.estimateAtMost', 'At most {count} customers; the rest is decided per customer when the campaign runs')
                                                        .replace('{count}', String(estimate.count)) })) : null] })) : null, selectedStep && selectedLocation ? (_jsxs("div", { className: "space-y-3", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsx(PanelLabel, { children: t(selectedStepMeta?.labelKey ?? `marketing_automation.step.${selectedStep.type}.label`, selectedStep.type) }), _jsxs("div", { className: "flex gap-1", children: [_jsx(IconButton, { type: "button", variant: "outline", size: "sm", disabled: selectedLocation.index === 0, "aria-label": t('marketing_automation.action.moveUp', 'Move up'), onClick: () => moveStep(selectedStep.id, -1), children: _jsx(ArrowUp, {}) }), _jsx(IconButton, { type: "button", variant: "outline", size: "sm", disabled: selectedLocation.index >= selectedLocation.siblingCount - 1, "aria-label": t('marketing_automation.action.moveDown', 'Move down'), onClick: () => moveStep(selectedStep.id, 1), children: _jsx(ArrowDown, {}) }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => duplicateSelected(selectedStep.id), children: t('marketing_automation.canvas.duplicate', 'Duplicate') })] })] }), selectedLocation.lane ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.canvas.node.split.variant', 'Variant {key}').replace('{key}', selectedLocation.lane.laneKey) })) : null, selectedSplit ? (_jsxs("div", { className: "space-y-2", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.canvas.split.hint', 'Each customer is assigned one variant and stays in it. Press "Add steps here" on a variant, then pick from the palette.') }), readVariants(selectedSplit).map((variant) => (_jsxs("div", { className: [
                                                            'space-y-2 rounded-md border p-2',
                                                            addTarget?.splitId === selectedSplit.id && addTarget?.laneKey === variant.key
                                                                ? 'border-primary'
                                                                : 'border-border',
                                                        ].join(' '), children: [_jsxs("div", { className: "flex gap-2", children: [_jsxs("div", { className: "min-w-0 flex-1 space-y-1", children: [_jsx(Label, { htmlFor: `variant-key-${variant.key}`, children: t('marketing_automation.field.variant.key', 'Variant') }), _jsx(Input, { id: `variant-key-${variant.key}`, defaultValue: variant.key, onBlur: (event) => {
                                                                                    const next = event.target.value.trim();
                                                                                    if (!next || next === variant.key)
                                                                                        return;
                                                                                    withSteps(updateVariant(definition.steps, selectedSplit.id, variant.key, { key: next }));
                                                                                } }, `variant-key-input-${variant.key}`), _jsx(Input, { id: `variant-label-${variant.key}`, placeholder: t('marketing_automation.field.variant.label', 'Name, e.g. 10% off'), defaultValue: variant.label ?? '', onBlur: (event) => {
                                                                                    withSteps(updateVariant(definition.steps, selectedSplit.id, variant.key, { label: event.target.value }));
                                                                                } }, `variant-label-input-${variant.key}-${variant.label ?? ''}`)] }), _jsxs("div", { className: "w-20 space-y-1", children: [_jsx(Label, { htmlFor: `variant-weight-${variant.key}`, children: t('marketing_automation.field.variant.weight', 'Weight') }), _jsx(Input, { id: `variant-weight-${variant.key}`, type: "number", min: 1, value: String(variant.weight), onChange: (event) => withSteps(updateVariant(definition.steps, selectedSplit.id, variant.key, { weight: Number(event.target.value) })) })] })] }), _jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsx("span", { className: "text-xs text-muted-foreground", children: t('marketing_automation.canvas.split.variantSteps', '{count} steps').replace('{count}', String(variant.steps.length)) }), _jsxs("div", { className: "flex gap-1", children: [_jsx(Button, { variant: addTarget?.splitId === selectedSplit.id && addTarget?.laneKey === variant.key
                                                                                    ? 'default'
                                                                                    : 'outline', size: "sm", onClick: () => setLaneTarget({ splitId: selectedSplit.id, laneKey: variant.key }), children: t('marketing_automation.action.addToVariant', 'Add steps here') }), _jsx(Button, { variant: "outline", size: "sm", onClick: () => withSteps(removeVariant(definition.steps, selectedSplit.id, variant.key)), children: t('marketing_automation.action.removeVariant', 'Remove variant') })] })] })] }, variant.key))), _jsx(Button, { variant: "outline", onClick: () => withSteps(addVariant(definition.steps, selectedSplit.id)), children: t('marketing_automation.action.addVariant', 'Add variant') })] })) : selectedStep.type === 'if_else' ? (_jsxs("div", { className: "space-y-2", children: [_jsx(PanelLabel, { children: t('marketing_automation.canvas.ifElse.condition', 'Condition') }), _jsx(AudienceBuilder, { value: selectedStep.params.condition ?? null, onChange: (condition) => updateStep(selectedStep.id, { ...selectedStep.params, condition }), fields: palette?.audienceFields ?? [], options: palette?.audienceOptions ?? {} })] })) : selectedStep.type === 'wait_for_event' ? (_jsxs("div", { className: "space-y-3", children: [_jsx(EventSelect, { value: typeof selectedStep.params.eventId === 'string' ? selectedStep.params.eventId : '', onChange: (eventId) => updateStep(selectedStep.id, { ...selectedStep.params, eventId }) }), _jsx(DurationInput, { "aria-label": t('marketing_automation.canvas.waitFor.timeout', 'How long to wait'), value: `${typeof selectedStep.params.timeoutValue === 'number' ? selectedStep.params.timeoutValue : 1}${selectedStep.params.timeoutUnit === 'hours' ? 'h' : selectedStep.params.timeoutUnit === 'days' ? 'd' : 'm'}`, onChange: (next) => {
                                                            const match = /^(\d+)(m|h|d)$/.exec(next.trim());
                                                            if (!match)
                                                                return;
                                                            const timeoutUnit = match[2] === 'h' ? 'hours' : match[2] === 'd' ? 'days' : 'minutes';
                                                            updateStep(selectedStep.id, { ...selectedStep.params, timeoutValue: Number(match[1]), timeoutUnit });
                                                        } })] })) : (_jsxs(_Fragment, { children: [selectedStep.type === 'http_webhook' ? (_jsx(HttpWebhookInspector, { values: selectedStep.params, onChange: (params) => updateStep(selectedStep.id, params) })) : selectedStep.type === 'send_sms' ? (_jsx(SmsInspector, { values: selectedStep.params, onChange: (params) => updateStep(selectedStep.id, params) })) : selectedStep.type === 'issue_promotion_code' ? (_jsx(IssuePromotionCodeInspector, { values: selectedStep.params, onChange: (params) => updateStep(selectedStep.id, params) })) : selectedStep.type === 'send_portal_message' ? (_jsx(SendPortalMessageInspector, { values: selectedStep.params, onChange: (params) => updateStep(selectedStep.id, params) })) : selectedStep.type === 'notify_staff_push' ? (_jsx(NotifyStaffPushInspector, { values: selectedStep.params, onChange: (params) => updateStep(selectedStep.id, params) })) : selectedStep.type === 'notify_slack' ? (_jsx(NotifyChannelInspector, { kind: "slack", values: selectedStep.params, onChange: (params) => updateStep(selectedStep.id, params) })) : selectedStep.type === 'notify_teams' ? (_jsx(NotifyChannelInspector, { kind: "teams", values: selectedStep.params, onChange: (params) => updateStep(selectedStep.id, params) })) : selectedStep.type.startsWith('custom:') ? (_jsx(NotifyChannelInspector, { kind: "slack", values: { ...selectedStep.params, missingExtension: true }, onChange: (params) => updateStep(selectedStep.id, params) })) : (_jsx(ParamFields, { fields: selectedStepMeta?.uiFields ?? [], values: selectedStep.params, onChange: (params) => updateStep(selectedStep.id, params) })), selectedStepMeta?.channel === 'email' ? (_jsxs("div", { className: "space-y-2 rounded-sm border border-border p-2", children: [_jsx(PanelLabel, { children: t('marketing_automation.ai.title', 'Draft with AI') }), _jsx(Textarea, { rows: 2, value: brief, placeholder: t('marketing_automation.ai.briefPlaceholder', 'What should this message say? e.g. remind them about the items they looked at, offer free delivery this week'), onChange: (event) => setBrief(event.target.value) }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", disabled: drafting, onClick: () => void requestDraft(selectedStep.id), children: drafting ? _jsx(Spinner, {}) : t('marketing_automation.ai.draft', 'Draft') }), _jsx(Button, { variant: "outline", disabled: rendering, onClick: () => void requestRender(selectedStep.id), children: rendering ? _jsx(Spinner, {}) : t('marketing_automation.render.preview', 'Preview') }), draft ? (_jsxs(_Fragment, { children: [_jsx(Button, { variant: "outline", onClick: () => {
                                                                                    updateStep(selectedStep.id, {
                                                                                        ...selectedStep.params,
                                                                                        subject: draft.subject,
                                                                                        bodyHtml: draft.bodyHtml,
                                                                                        bodyText: draft.bodyText,
                                                                                    });
                                                                                    setDraft(null);
                                                                                }, children: t('marketing_automation.ai.apply', 'Use this draft') }), _jsx(Button, { variant: "outline", onClick: () => setDraft(null), children: t('marketing_automation.ai.discard', 'Discard') })] })) : null] }), rendered ? (_jsxs("div", { className: "space-y-1", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsx("div", { className: "text-xs font-medium text-foreground", children: rendered.subject }), _jsx(Button, { variant: "outline", size: "sm", onClick: () => setRendered(null), children: t('marketing_automation.render.close', 'Close') })] }), rendered.personalised ? null : (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.render.noSubject', 'No customer chosen, so the placeholders are empty. Pick one under "Preview for" to fill them in.') })), _jsx(PreviewFrame, { title: t('marketing_automation.render.preview', 'Preview'), className: "h-64 w-full rounded-sm border border-border bg-background", html: rendered.html })] })) : null, draft ? (_jsxs("div", { className: "space-y-1", children: [_jsx("div", { className: "text-xs font-medium text-foreground", children: draft.subject }), _jsx("pre", { className: "max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs text-muted-foreground", children: draft.bodyHtml })] })) : null] })) : null, selectedStepMeta?.channel === 'email' && (palette?.contentBlocks ?? []).length > 0 ? (_jsxs("div", { className: "space-y-1", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.blocks.available', 'Reusable blocks you can paste into the body:') }), _jsx("div", { className: "flex flex-wrap gap-1", children: (palette?.contentBlocks ?? []).map((block) => (_jsx("span", { className: "rounded-sm bg-muted px-2 py-1 font-mono text-xs text-muted-foreground", children: `{{block:${block.key}}}` }, block.key))) })] })) : null] })), selectedStep.type === 'send_email' || selectedStep.type === 'nps_survey' ? (_jsx(Button, { type: "button", variant: "outline", onClick: () => setComposerOpen(true), children: t('marketing_automation.composer.open', 'Edit message') })) : null, selectedStep.type === 'send_email' ? (_jsx(Button, { type: "button", variant: "outline", onClick: () => setStudioOpen(true), children: t('marketing_automation.studio.open', 'Open in Email Studio') })) : null, selectedStepMeta?.channel === 'email' ? (_jsx(Button, { variant: "outline", disabled: testSending || dirty, title: dirty ? t('marketing_automation.canvas.unsavedChanges', 'Unsaved changes') : undefined, onClick: () => void sendTest(selectedStep.id), children: testSending ? _jsx(Spinner, {}) : t('marketing_automation.testSend.run', 'Send a test to me') })) : null, _jsx(Button, { variant: "outline", onClick: () => removeNode(selectedStep.id), children: t('marketing_automation.action.removeNode', 'Remove') })] })) : null, selectedScheduleTrigger && selectedNodeId ? (_jsxs("div", { className: "space-y-3", children: [_jsx(PanelLabel, { children: t('marketing_automation.canvas.node.schedule.title', 'Schedule') }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "schedule-interval", children: t('marketing_automation.field.schedule.interval', 'Run every') }), _jsx(Input, { id: "schedule-interval", value: selectedScheduleTrigger.scheduleValue, placeholder: "1d", onChange: (event) => updateScheduleTrigger(selectedNodeId, { scheduleValue: event.target.value }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.field.schedule.intervalHint', 'Minutes, hours or days: 30m, 6h, 1d.') })] }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "schedule-reentry", children: t('marketing_automation.field.schedule.reentry', 'Re-enter the same customer after (days)') }), _jsx(Input, { id: "schedule-reentry", type: "number", min: 1, value: selectedScheduleTrigger.reentryAfterDays ?? '', placeholder: t('marketing_automation.field.schedule.reentryOnce', 'Once ever'), onChange: (event) => {
                                                            const raw = event.target.value.trim();
                                                            const parsed = Number.parseInt(raw, 10);
                                                            // Empty means "once ever", which is the safe default for a sweep whose audience
                                                            // stays true — not "re-enter immediately".
                                                            updateScheduleTrigger(selectedNodeId, {
                                                                reentryAfterDays: raw && Number.isFinite(parsed) && parsed > 0 ? parsed : null,
                                                            });
                                                        } })] }), selectedSweepSource?.defaultWithinDays !== null && selectedSweepSource ? (_jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "schedule-within", children: t('marketing_automation.field.schedule.withinDays', 'Window (days)') }), _jsx(Input, { id: "schedule-within", type: "number", min: 1, value: typeof selectedScheduleTrigger.sweepParams?.withinDays === 'number'
                                                            ? selectedScheduleTrigger.sweepParams.withinDays
                                                            : '', onChange: (event) => {
                                                            const parsed = Number.parseInt(event.target.value, 10);
                                                            updateScheduleTrigger(selectedNodeId, {
                                                                sweepParams: Number.isFinite(parsed) && parsed > 0 ? { withinDays: parsed } : {},
                                                            });
                                                        } })] })) : null, _jsx(Button, { variant: "outline", onClick: () => activeTriggerId && removeNode(activeTriggerId), children: t('marketing_automation.action.removeNode', 'Remove') })] })) : null, !audienceSelected && !selectedStep && !selectedScheduleTrigger && selectedNodeId ? (_jsxs("div", { className: "space-y-2", children: [selectedTrigger?.kind === 'event' && selectedTrigger.eventId === 'marketing_automation.inbound.received' ? (_jsxs("div", { className: "text-xs text-muted-foreground", children: [t('marketing_automation.hooks.triggerHint', 'This campaign starts when something posts to one of its inbound hooks. Create one under Inbound hooks.'), ' ', _jsx("a", { className: "underline", href: "/backend/marketing/inbound-hooks", children: t('marketing_automation.hooks.title', 'Inbound hooks') })] })) : null, _jsx(Button, { variant: "outline", onClick: () => activeTriggerId && removeNode(activeTriggerId), children: t('marketing_automation.action.removeNode', 'Remove') })] })) : null, !selectedNodeId ? (_jsxs("div", { className: "space-y-4", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.canvas.edge.derivedHint', 'Steps run top to bottom. Use + on a connection to insert a step.') }), _jsxs("div", { className: "space-y-2", children: [_jsx(PanelLabel, { children: t('marketing_automation.history.title', 'History') }), revisions === null ? (_jsx(Button, { variant: "outline", onClick: () => void loadRevisions(), children: t('marketing_automation.history.load', 'Show saved versions') })) : revisions.length === 0 ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.history.empty', 'No versions recorded yet — the next save will start the history.') })) : (_jsx("ul", { className: "space-y-1", children: revisions.map((revision) => (_jsxs(RecordRow, { className: "text-xs", children: [_jsxs("span", { className: "text-foreground", children: [t('marketing_automation.history.version', 'v{version}').replace('{version}', String(revision.version)), ' — ', formatDateTime(revision.createdAt), revision.note.startsWith('restored:')
                                                                            ? ` — ${t('marketing_automation.history.restoredFrom', 'restored v{from}').replace('{from}', revision.note.slice('restored:'.length))}`
                                                                            : '', revision.note.startsWith('winner:')
                                                                            ? ` — ${t('marketing_automation.history.winnerApplied', 'promoted {variant}').replace('{variant}', revision.note.slice('winner:'.length))}`
                                                                            : ''] }), _jsxs("span", { className: "flex shrink-0 items-center gap-2", children: [_jsx("span", { className: "text-muted-foreground", children: t('marketing_automation.history.counts', '{steps} steps · {triggers} triggers')
                                                                                .replace('{steps}', String(revision.stepCount))
                                                                                .replace('{triggers}', String(revision.triggerCount)) }), _jsx(Button, { variant: "outline", size: "sm", disabled: restoring, onClick: () => void restoreRevision(revision.version), children: t('marketing_automation.history.restore', 'Restore') })] })] }, revision.version))) }))] }), _jsxs("div", { className: "space-y-2", children: [_jsx(PanelLabel, { children: t('marketing_automation.preview.title', 'Preview for a customer') }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.preview.hint', 'Shows every step and when it would happen, with the send rules applied. Sends nothing.') }), _jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "preview-subject", children: t('marketing_automation.preview.subject', 'Preview for') }), _jsx(CustomerPicker, { id: "preview-subject", value: previewSubject, onChange: (customerEntityId) => { setPreviewSubject(customerEntityId); setPreview(null); } })] }), _jsx(Button, { variant: "outline", disabled: previewing || !previewSubject.trim() || dirty, title: dirty ? t('marketing_automation.canvas.unsavedChanges', 'Unsaved changes') : undefined, onClick: () => void runPreview(), children: previewing ? _jsx(Spinner, {}) : t('marketing_automation.preview.run', 'Preview') }), preview ? (_jsxs("div", { className: "space-y-1", children: [!preview.entered ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.preview.notEntered', 'The audience would not admit this customer.') })) : null, Object.entries(preview.variantChoices).map(([splitId, variant]) => (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.preview.variant', '{split}: variant {key}')
                                                                    .replace('{split}', splitId)
                                                                    .replace('{key}', variant) }, splitId))), preview.entries.map((entry, index) => (_jsx("div", { className: "flex items-baseline justify-between gap-2 border-b border-border py-1 text-xs", children: entry.kind === 'pause' ? (_jsxs(_Fragment, { children: [_jsx("span", { className: "truncate text-muted-foreground", children: t(`marketing_automation.preview.pause.${entry.reason}`, entry.reason) }), _jsx("span", { className: "shrink-0 text-muted-foreground", children: formatDateTime(entry.until) })] })) : (_jsxs(_Fragment, { children: [_jsxs("span", { className: "truncate text-foreground", children: [t(`marketing_automation.step.${entry.type}.label`, entry.type), entry.status === 'skipped' ? (_jsxs("span", { className: "text-muted-foreground", children: [" \u2014 ", entry.detail ?? t('marketing_automation.preview.skipped', 'skipped')] })) : null] }), _jsx("span", { className: "shrink-0 text-muted-foreground", children: formatDateTime(entry.at) })] })) }, `${index}`))), preview.entered && preview.entries.length === 0 ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.preview.noSteps', 'This campaign has no steps to run.') })) : null, preview.stoppedBecause !== 'completed' ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t(`marketing_automation.preview.stopped.${preview.stoppedBecause}`, preview.stoppedBecause) })) : null] })) : null] }), _jsxs("div", { className: "space-y-3", children: [_jsx(PanelLabel, { children: t('marketing_automation.sendPolicy.title', 'Send rules') }), _jsx(CheckboxField, { id: "policy-send-hour-on", label: t('marketing_automation.sendPolicy.sendHour', 'Send at a fixed hour, in the recipient\'s local time'), description: t('marketing_automation.sendPolicy.sendHourHint', 'A message that comes due later than this waits for the hour to come round again, so it suits scheduled campaigns rather than reactions to something a customer just did. Quiet hours still apply, and an hour inside them is refused when you save.'), checked: definition.sendPolicy?.sendHour != null, onCheckedChange: (next) => updateSendPolicy({ sendHour: next === true ? 9 : null }) }), definition.sendPolicy?.sendHour != null ? (_jsxs("div", { className: "w-24 space-y-1 pl-6", children: [_jsx(Label, { htmlFor: "policy-send-hour", children: t('marketing_automation.sendPolicy.sendHourLabel', 'Hour (0–23)') }), _jsx(Input, { id: "policy-send-hour", type: "number", min: 0, max: 23, value: definition.sendPolicy.sendHour, onChange: (event) => updateSendPolicy({ sendHour: clampHour(event.target.value, 9) }) })] })) : null, _jsx(CheckboxField, { id: "policy-optimize", label: t('marketing_automation.sendPolicy.optimizeSendTime', 'Send at the hour each customer usually opens email'), description: definition.sendPolicy?.sendHour != null
                                                            ? t('marketing_automation.sendPolicy.optimizeSendTimeOverridden', 'Ignored while a fixed hour is set above: a decision outranks a guess about the same question.')
                                                            : t('marketing_automation.sendPolicy.optimizeSendTimeHint', 'Needs a few opens from that customer first; until then the message goes out immediately.'), checked: definition.sendPolicy?.optimizeSendTime === true, disabled: definition.sendPolicy?.sendHour != null, onCheckedChange: (next) => updateSendPolicy({ optimizeSendTime: next === true }) }), _jsxs("div", { 'data-tour': 'marketing_automation.journey.guardrails-bar', children: [_jsx(CheckboxField, { id: "policy-quiet", label: t('marketing_automation.sendPolicy.quietHours', 'Do not send during quiet hours'), checked: definition.sendPolicy?.quietHours != null, onCheckedChange: (next) => updateSendPolicy({
                                                                    // A sensible night window rather than 00:00–00:00, which means "never send".
                                                                    quietHours: next === true ? { startHour: 21, endHour: 8 } : null,
                                                                }) }), definition.sendPolicy?.quietHours ? (_jsxs("div", { className: "flex gap-2 pl-6", children: [_jsxs("div", { className: "w-24 space-y-1", children: [_jsx(Label, { htmlFor: "policy-quiet-start", children: t('marketing_automation.sendPolicy.quietFrom', 'From (hour)') }), _jsx(Input, { id: "policy-quiet-start", type: "number", min: 0, max: 23, value: definition.sendPolicy.quietHours.startHour, onChange: (event) => updateSendPolicy({
                                                                                    quietHours: {
                                                                                        startHour: clampHour(event.target.value, 21),
                                                                                        endHour: definition.sendPolicy?.quietHours?.endHour ?? 8,
                                                                                    },
                                                                                }) })] }), _jsxs("div", { className: "w-24 space-y-1", children: [_jsx(Label, { htmlFor: "policy-quiet-end", children: t('marketing_automation.sendPolicy.quietTo', 'To (hour)') }), _jsx(Input, { id: "policy-quiet-end", type: "number", min: 0, max: 23, value: definition.sendPolicy.quietHours.endHour, onChange: (event) => updateSendPolicy({
                                                                                    quietHours: {
                                                                                        startHour: definition.sendPolicy?.quietHours?.startHour ?? 21,
                                                                                        endHour: clampHour(event.target.value, 8),
                                                                                    },
                                                                                }) })] })] })) : null] }), _jsx(CheckboxField, { id: "policy-cap", label: t('marketing_automation.sendPolicy.frequencyCap', 'Limit how many messages one customer receives'), description: t('marketing_automation.sendPolicy.frequencyCapHint', 'Counted across every campaign, not just this one.'), checked: definition.sendPolicy?.frequencyCap != null, onCheckedChange: (next) => updateSendPolicy({
                                                            frequencyCap: next === true ? { maxMessages: 3, windowHours: 24 } : null,
                                                        }) }), definition.sendPolicy?.frequencyCap ? (_jsxs("div", { className: "flex gap-2 pl-6", children: [_jsxs("div", { className: "w-24 space-y-1", children: [_jsx(Label, { htmlFor: "policy-cap-max", children: t('marketing_automation.sendPolicy.capMax', 'At most') }), _jsx(Input, { id: "policy-cap-max", type: "number", min: 1, value: definition.sendPolicy.frequencyCap.maxMessages, onChange: (event) => updateSendPolicy({
                                                                            frequencyCap: {
                                                                                maxMessages: Math.max(Number.parseInt(event.target.value, 10) || 1, 1),
                                                                                windowHours: definition.sendPolicy?.frequencyCap?.windowHours ?? 24,
                                                                            },
                                                                        }) })] }), _jsxs("div", { className: "w-24 space-y-1", children: [_jsx(Label, { htmlFor: "policy-cap-window", children: t('marketing_automation.sendPolicy.capWindow', 'Per (hours)') }), _jsx(Input, { id: "policy-cap-window", type: "number", min: 1, value: definition.sendPolicy.frequencyCap.windowHours, onChange: (event) => updateSendPolicy({
                                                                            frequencyCap: {
                                                                                maxMessages: definition.sendPolicy?.frequencyCap?.maxMessages ?? 3,
                                                                                windowHours: Math.max(Number.parseInt(event.target.value, 10) || 1, 1),
                                                                            },
                                                                        }) })] })] })) : null] })] })) : null] })] })] }), _jsx(CampaignTemplateGallery, { open: galleryOpen, onOpenChange: setGalleryOpen, onPick: applyTemplate }), _jsx(StepQuickAddPopover, { open: pendingInsert !== null, steps: palette?.steps ?? [], onClose: () => setPendingInsert(null), onPick: (type) => pendingInsert && placeStep(type, pendingInsert) }), composerOpen && selectedStep && (selectedStep.type === 'send_email' || selectedStep.type === 'nps_survey') ? (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4", children: _jsxs("div", { className: "flex h-[85vh] w-full max-w-[1280px] flex-col rounded-xl border border-border bg-card p-4 shadow-xl", children: [_jsxs("div", { className: "mb-3 flex items-center justify-between", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t('marketing_automation.composer.title', 'Edit message') }), _jsx(Button, { type: "button", onClick: () => setComposerOpen(false), children: t('marketing_automation.composer.done', 'Done') })] }), _jsx("div", { className: "min-h-0 flex-1", children: _jsx(EmailComposer, { value: {
                                    subject: typeof selectedStep.params.subject === 'string' ? selectedStep.params.subject : '',
                                    bodyHtml: typeof selectedStep.params.bodyHtml === 'string' ? selectedStep.params.bodyHtml : '',
                                    bodyText: typeof selectedStep.params.bodyText === 'string' ? selectedStep.params.bodyText : '',
                                }, blocks: palette?.contentBlocks ?? [], showSubject: true, onChange: (next) => updateStep(selectedStep.id, { ...selectedStep.params, ...next }), onTestSend: () => void sendTest(selectedStep.id), onDraft: () => void requestDraft(selectedStep.id) }) })] }) })) : null, studioOpen && selectedStep?.type === 'send_email' ? (_jsx(EmailStudioModal, { open: true, subject: typeof selectedStep.params.subject === 'string' ? selectedStep.params.subject : '', bodyHtml: typeof selectedStep.params.bodyHtml === 'string' ? selectedStep.params.bodyHtml : '', document: selectedStep.params.emailDocument ?? null, hasCatalog: palette?.capabilities?.hasCatalog, hasAttachments: palette?.capabilities?.hasAttachments, onClose: () => setStudioOpen(false), onSave: (next) => {
                    updateStep(selectedStep.id, { ...selectedStep.params, ...next });
                    setStudioOpen(false);
                } })) : null, _jsx(ExitAndReentryDrawer, { open: exitOpen, campaignId: campaignId, isEnabled: isEnabled, exit: definition.exit ?? null, reentry: {
                    mode: definition.reentryPolicy?.mode === 'after_cooldown' ? 'after_cooldown' : 'once',
                    reentryAfterDays: definition.reentryPolicy?.reentryAfterDays ?? 30,
                }, fields: palette?.exitFields ?? palette?.audienceFields ?? [], options: palette?.audienceOptions ?? {}, onClose: () => setExitOpen(false), onSave: (next) => {
                    mutate({ definition: { ...definition, exit: next.exit, reentryPolicy: next.reentry } });
                    setExitOpen(false);
                } }), ConfirmDialogElement] }));
}
