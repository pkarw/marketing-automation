import { OptionalProps } from "@mikro-orm/core";
import { Entity, Index, PrimaryKey, Property, Unique } from "@mikro-orm/decorators/legacy";
/**
 * A campaign: which platform events start it, who it applies to, and what it does.
 *
 * The authored graph lives in one `definition` jsonb column rather than child tables. That
 * keeps a save a single row update — no delete-and-reinsert of child rows, so step ids stay
 * stable and an in-flight run is never orphaned by an edit. Triggers are the exception: they
 * are projected into their own indexed table because "which campaigns listen to this event"
 * is the one query that runs on every single platform event.
 */
@Entity({ tableName: 'marketing_campaigns' })
@Index({ name: 'mkt_campaigns_scope_enabled_idx', properties: ['tenantId', 'organizationId', 'isEnabled'] })
@Index({ name: 'mkt_campaigns_scope_deleted_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
export class MarketingCampaign {
    [OptionalProps]?: 'isEnabled' | 'breakerResetAt' | 'breakerTrippedAt' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'mode' | 'broadcastConfig' | 'origin' | 'reviewedAt' | 'salesChannelId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ type: 'text' })
    name!: string;
    @Property({ type: 'text', nullable: true })
    description?: string | null;
    /**
     * When the deliverability breaker's view of this campaign was last reset.
     *
     * Set every time somebody ENABLES the campaign, and read by the breaker as the earliest failure it may
     * count. Without it the breaker counted the whole window, so an operator who fixed the cause and re-enabled
     * had the campaign paused again on the next sweep — by the same failures they had just dealt with — and the
     * only way out was waiting the window out without being told so.
     *
     * Not `updatedAt`: that moves on any edit, and a guardrail whose memory is cleared by an unrelated save is
     * one that stops guarding at the moment somebody is editing. This moves only on the act that means "I have
     * dealt with it".
     */
    @Property({ name: 'breaker_reset_at', type: Date, nullable: true })
    breakerResetAt?: Date | null;
    /**
     * When the deliverability breaker switched this campaign off, if it was the breaker that did.
     *
     * Without it, a campaign the module paused automatically is indistinguishable from one somebody switched off
     * on purpose: both render a plain off toggle. The obvious action on an off toggle is to switch it back on —
     * and the breaker undoes that on the next sweep, so an operator can fight their own guardrail without ever
     * being told it is there. The in-app notification said so once; it is read, dismissed, or seen by a different
     * person.
     *
     * Cleared when somebody enables the campaign, in the same place `breakerResetAt` is set, because that is the
     * act that says "I have dealt with the cause".
     */
    @Property({ name: 'breaker_tripped_at', type: Date, nullable: true })
    breakerTrippedAt?: Date | null;
    /** Default off: a half-authored campaign must never send. */
    @Property({ name: 'is_enabled', type: 'boolean', default: false })
    isEnabled!: boolean;
    /** `CampaignDefinition` — audience expression, ordered steps, canvas layout. */
    @Property({ type: 'jsonb' })
    definition!: Record<string, unknown>;
    /**
     * `journey` is every campaign this module has ever stored. `broadcast` is a one-shot send that
     * reuses the same engine, consent, cap and tracking — it is not a second sender.
     */
    @Property({ type: 'text', default: 'journey' })
    mode!: 'journey' | 'broadcast';
    /** Scheduling, batching and the broadcast A/B test. Null on a journey. */
    @Property({ name: 'broadcast_config', type: 'jsonb', nullable: true })
    broadcastConfig?: Record<string, unknown> | null;
    /** Who first authored this draft. Null when a person did, which is the historical case. */
    @Property({ type: 'text', nullable: true })
    origin?: 'ai' | 'mcp' | null;
    /** Set when a person saves a draft an agent wrote. Null means it has not been reviewed. */
    @Property({ name: 'reviewed_at', type: Date, nullable: true })
    reviewedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
}
/**
 * Projection of the campaign's triggers, one row per way the campaign can start.
 *
 * Two kinds, because marketing campaigns genuinely start two ways:
 *
 *  - `event` — a platform event id (`sales.order.created`) reacts to something that happened.
 *    Using the event id directly rather than an invented code means there is no translation
 *    layer to keep in sync and any module's event can start a campaign.
 *  - `schedule` — a periodic sweep over the audience, which is how "customers who have not
 *    ordered in 90 days" has to work: nothing happens to make somebody inactive, so there is
 *    no event to react to.
 *
 * Kept in its own indexed table rather than inside the campaign's jsonb because "which
 * campaigns listen to this event" runs on every single platform event.
 */
@Entity({ tableName: 'marketing_campaign_triggers' })
@Unique({ name: 'mkt_triggers_campaign_event_uq', properties: ['campaignId', 'eventId'] })
@Index({ name: 'mkt_triggers_lookup_idx', properties: ['tenantId', 'organizationId', 'eventId'] })
@Index({ name: 'mkt_triggers_kind_idx', properties: ['tenantId', 'organizationId', 'kind'] })
export class MarketingCampaignTrigger {
    [OptionalProps]?: 'kind' | 'createdAt' | 'updatedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ type: 'text', default: 'event' })
    kind!: 'event' | 'schedule';
    /** Set for `event` triggers. Null for a scheduled sweep. */
    @Property({ name: 'event_id', type: 'text', nullable: true })
    eventId?: string | null;
    /** Set for `schedule` triggers: an interval or cron expression the sweep runs on. */
    @Property({ name: 'schedule_value', type: 'text', nullable: true })
    scheduleValue?: string | null;
    /**
     * How long a subject stays ineligible for re-entry after a run of this campaign.
     *
     * A sweep re-evaluates the same audience every tick, so without this a customer who has not
     * ordered in 90 days would be mailed on every single tick. Null means "enrol at most once,
     * ever".
     */
    @Property({ name: 'reentry_after_days', type: 'integer', nullable: true })
    reentryAfterDays?: number | null;
    /**
     * What a scheduled sweep iterates over. Set for `schedule` triggers, null for `event`.
     *
     * A sweep has to be told its candidate set, because the two useful kinds are genuinely
     * different shapes: re-engagement walks customers and asks "is this one dormant", while
     * offer-expiry walks quotes and asks "does this one lapse soon". Collapsing them into one
     * source would mean scanning every customer to find a handful of expiring quotes.
     */
    /**
     * Which sweep source iterates for this trigger. A registry id (`lib/sweep-sources.ts`), kept as
     * plain text rather than a union here: sources are additive and a third-party module may contribute
     * one, so the enum belongs in the validator that guards writes, not in the column's type.
     */
    @Property({ name: 'sweep_source', type: 'text', nullable: true })
    sweepSource?: string | null;
    /** Source-specific knobs, e.g. `{ withinDays: 7 }` for expiring quotes. */
    @Property({ name: 'sweep_params', type: 'jsonb', nullable: true })
    sweepParams?: Record<string, unknown> | null;
    /**
     * When this trigger last swept. The module's tick is fixed, so this is what makes a campaign's
     * own `scheduleValue` mean something instead of being decoration.
     */
    @Property({ name: 'last_swept_at', type: Date, nullable: true })
    lastSweptAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
/**
 * One subject's journey through one campaign.
 *
 * This single table does three jobs that were separate concerns in the Magento original: it
 * parks a waiting journey, it records what each step did, and it is the source for campaign
 * reporting. `stepLog` is an append-only array of per-step outcomes, which is what a funnel
 * reads.
 *
 * The claim is deliberately separate from completion: `status='claimed'` plus `claimedAt` and
 * `claimToken` hold the row under a lease, while `completedAt` records the end. A worker that
 * dies mid-step leaves a claimed row that the lease lets another worker recover, instead of
 * stranding it forever.
 */
@Entity({ tableName: 'marketing_campaign_runs' })
/**
 * One run per (campaign, event occurrence), enforced by the database rather than by a check.
 *
 * A check-then-insert cannot be made safe: two workers handed the same redelivered job both read
 * "no run yet" and both insert. Partial, so the sweep's key-less runs are unaffected, and erasable,
 * so a legitimate repeat after the window is still allowed.
 */
/**
 * One ACTIVE run per (campaign, subject), enforced by the database.
 *
 * `hasActiveRun` checks this before enrolling, but a check is a read: the dispatch worker runs eight
 * jobs at a time, so two events for the same subject can both pass it and both insert — and the
 * customer then walks the campaign twice, which is exactly what the check exists to prevent. The
 * occurrence index does not cover it, because those two runs come from DIFFERENT events and so carry
 * different keys.
 *
 * Partial on the active statuses, so a customer may legitimately enter again once the previous run has
 * completed or died, and on a non-null subject, because a subject-less run is not about anybody.
 */
@Index({
    name: 'marketing_runs_active_subject_uniq',
    expression: `create unique index "marketing_runs_active_subject_uniq" on "marketing_campaign_runs" ("tenant_id", "organization_id", "campaign_id", "subject_entity_id") where subject_entity_id is not null and status in ('running', 'waiting', 'claimed')`,
})
@Index({
    name: 'marketing_runs_occurrence_uniq',
    expression: 'create unique index "marketing_runs_occurrence_uniq" on "marketing_campaign_runs" ("tenant_id", "organization_id", "campaign_id", "occurrence_key") where occurrence_key is not null',
})
@Index({ name: 'mkt_runs_due_idx', properties: ['resumeAt', 'status'] })
@Index({ name: 'mkt_runs_entry_idx', properties: ['campaignId', 'subjectEntityId', 'status'] })
@Index({ name: 'mkt_runs_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
/**
 * Runs BY SUBJECT, which no existing index answers.
 *
 * `mkt_runs_entry_idx` leads with `campaign_id`, so the three queries that ask about a person across all
 * campaigns cannot use it: the dispatch-depth budget (`countRunsStartedSince`, run once per candidate on every
 * sweep), the engagement aggregate in the subject document, and the send-hour histogram. `EXPLAIN` on the first
 * showed a sequential scan of the whole table.
 */
@Index({ name: 'mkt_runs_subject_window_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'startedAt'] })
export class MarketingCampaignRun {
    [OptionalProps]?: 'currentStepIndex' | 'currentStepId' | 'triggerContext' | 'stepLog' | 'status' | 'attempts' | 'startedAt' | 'createdAt' | 'updatedAt' | 'pinnedTemplateVersionId' | 'pinnedJourneyVersionId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /** Denormalized so the re-entry guard never has to decode the context blob. */
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ name: 'trigger_event_id', type: 'text' })
    triggerEventId!: string;
    /**
     * Identifies the event delivery that started this run, so a redelivery cannot start a second one.
     *
     * Null for a run a sweep started — a sweep has no event occurrence, and its re-entry policy is
     * what governs repeats there. Erased once the dedup window has passed, which is what keeps the
     * unique index below from turning every `unlimited` re-entry policy into `once`.
     */
    @Property({ name: 'occurrence_key', type: 'text', nullable: true })
    occurrenceKey?: string | null;
    /**
     * Which lane each split assigned this run, recorded when the run started.
     *
     * Stored rather than recomputed. The choice is deterministic, so recomputing it from the definition
     * would agree — until the author edits the split, at which point every historical run would be
     * re-attributed to a lane it never walked, and an A/B result would quietly become fiction.
     */
    @Property({ name: 'variant_choices', type: 'jsonb', nullable: true })
    variantChoices?: Record<string, string> | null;
    /** JSON-serializable dispatch context, including patches earlier steps contributed. */
    /**
     * The run's own facts: ids, scope, the event that started it, whatever steps patched in.
     *
     * Queryable on purpose. The erasure finds a person's runs with `context ->> 'subjectEntityId'`, and an
     * encrypted column cannot answer that — which is why the free-form half lives in `triggerContext` instead
     * of here.
     */
    @Property({ type: 'jsonb' })
    context!: Record<string, unknown>;
    /**
     * What the trigger carried, as it arrived. ENCRYPTED.
     *
     * An inbound hook copies every key a partner posted — `readInboundPayload` does not filter — so a first
     * name, a phone number and an address all land here. It used to sit inside `context`, where it was stored
     * in plaintext jsonb that the runs API returns and every replica carries.
     *
     * Split out rather than encrypting `context` whole, because the erasure queries that jsonb in SQL. The
     * split is applied at the persistence boundary (`lib/run-context.ts`), so everything above the database
     * still sees one `AutomationContext` with `trigger` on it and `{{trigger.*}}` keeps resolving in copy.
     */
    @Property({ name: 'trigger_context', type: 'json', nullable: true })
    triggerContext?: Record<string, unknown> | null;
    /** Index of the step to execute next. */
    @Property({ name: 'current_step_index', type: 'integer', default: 0 })
    currentStepIndex!: number;
    /**
     * The id of the step this run is parked at.
     *
     * The index beside it is a position in the flattened definition, and that flattening changes when an
     * author edits the campaign or an A/B test promotes its winner — so on its own it resumes a parked
     * subject into whatever step now occupies that position, which can be the other variant's. Null on
     * runs that parked before this column existed, and on a run parked past the end of the definition.
     */
    @Property({ name: 'current_step_id', type: 'text', nullable: true })
    currentStepId?: string | null;
    @Property({ name: 'step_log', type: 'jsonb', default: '[]' })
    stepLog!: Record<string, unknown>[];
    @Property({ type: 'text', default: 'running' })
    status!: 'running' | 'waiting' | 'claimed' | 'completed' | 'failed' | 'dead' | 'exited' | 'paused';
    /** When a wait step parked this run. */
    @Property({ name: 'resume_at', type: Date, nullable: true })
    resumeAt?: Date | null;
    @Property({ name: 'claimed_at', type: Date, nullable: true })
    claimedAt?: Date | null;
    @Property({ name: 'claim_token', type: 'uuid', nullable: true })
    claimToken?: string | null;
    @Property({ type: 'integer', default: 0 })
    attempts!: number;
    @Property({ name: 'last_error', type: 'text', nullable: true })
    lastError?: string | null;
    @Property({ name: 'next_retry_at', type: Date, nullable: true })
    nextRetryAt?: Date | null;
    @Property({ name: 'started_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    startedAt!: Date;
    @Property({ name: 'completed_at', type: Date, nullable: true })
    completedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    /** Immutable Email Studio / form revision pinned when the run started. */
    @Property({ name: 'pinned_template_version_id', type: 'uuid', nullable: true })
    pinnedTemplateVersionId?: string | null;
    /** Immutable journey graph revision pinned when the run started. */
    @Property({ name: 'pinned_journey_version_id', type: 'uuid', nullable: true })
    pinnedJourneyVersionId?: string | null;
}
/**
 * Append-only record of a dispatch that could not be processed at all.
 *
 * Scope columns are nullable because a malformed payload may not identify either. `updatedAt`
 * exists only for uniformity with the repo's column convention and is never written — this is
 * not a user-editable entity.
 */
@Entity({ tableName: 'marketing_dispatch_dead_letters' })
@Index({ name: 'mkt_dead_letters_created_idx', properties: ['createdAt'] })
export class MarketingDispatchDeadLetter {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'jobType' | 'provider' | 'attempts' | 'errorCodeNormalized' | 'encryptedReplayEnvelope' | 'envelopeExpiresAt' | 'envelopeErasedReason' | 'dismissedAt' | 'replayedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid', nullable: true })
    organizationId?: string | null;
    @Property({ name: 'tenant_id', type: 'uuid', nullable: true })
    tenantId?: string | null;
    @Property({ type: 'text' })
    source!: 'dispatch' | 'resume';
    @Property({ name: 'event_id', type: 'text', nullable: true })
    eventId?: string | null;
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ type: 'jsonb' })
    payload!: Record<string, unknown>;
    @Property({ type: 'text' })
    error!: string;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'job_type', type: 'text', nullable: true })
    jobType?: string | null;
    @Property({ type: 'text', nullable: true })
    provider?: string | null;
    @Property({ type: 'integer', default: 1 })
    attempts: number = 1;
    @Property({ name: 'error_code_normalized', type: 'text', nullable: true })
    errorCodeNormalized?: string | null;
    @Property({ name: 'encrypted_replay_envelope', type: 'text', nullable: true })
    encryptedReplayEnvelope?: string | null;
    @Property({ name: 'envelope_expires_at', type: Date, nullable: true })
    envelopeExpiresAt?: Date | null;
    @Property({ name: 'envelope_erased_reason', type: 'text', nullable: true })
    envelopeErasedReason?: 'ttl_expired' | 'gdpr_erasure' | null;
    @Property({ name: 'dismissed_at', type: Date, nullable: true })
    dismissedAt?: Date | null;
    @Property({ name: 'replayed_at', type: Date, nullable: true })
    replayedAt?: Date | null;
}
/**
 * One outbound message a campaign sent, per subject per channel.
 *
 * Exists so volume can be capped ACROSS campaigns: a frequency cap that only counted sends
 * within its own campaign would let five campaigns each politely send one message and still
 * bury the customer. This is also the table a delivery/funnel report reads, which is why it
 * records suppressions rather than silently dropping them.
 */
@Entity({ tableName: 'marketing_message_sends' })
@Index({ name: 'mkt_sends_subject_window_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'sentAt'] })
@Index({ name: 'mkt_sends_campaign_idx', properties: ['campaignId', 'sentAt'] })
/**
 * The index the highest-QPS path in this module needs.
 *
 * Every open and every click looks this row up by `(run_id, step_id)` — the tracking token carries those and
 * nothing else. Neither existing index leads with `run_id`, so `EXPLAIN` showed the lookup taking the
 * `(tenant_id, organization_id)` prefix of the subject index and leaving `run_id` as a FILTER: a scan of the
 * tenant's entire send history per pixel fetch. Tracking tokens never expire, by design — they have to keep
 * working from a mail archive — so opens keep arriving indefinitely and this path only gets busier.
 */
@Index({ name: 'mkt_sends_run_step_idx', properties: ['runId', 'stepId'] })
export class MarketingMessageSend {
    [OptionalProps]?: 'status' | 'sentAt' | 'createdAt' | 'updatedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ name: 'run_id', type: 'uuid', nullable: true })
    runId?: string | null;
    @Property({ name: 'step_id', type: 'text', nullable: true })
    stepId?: string | null;
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ type: 'text' })
    channel!: 'email' | 'sms' | 'push' | 'portal' | 'ads' | 'whatsapp' | 'web_push';
    /** `suppressed` records a send the frequency cap or quiet hours refused, with a reason. */
    /**
     * `reserved` is a send that has been counted against the frequency caps and has not gone out yet.
     *
     * The caps used to be check-then-send: count what this subject has had, decide, then hand the message to
     * the transport. Three workers running three campaigns for the same person all counted the same number and
     * all sent, so "at most two a week" delivered four. A row written BEFORE the transport call, and counted
     * like a sent one, is what makes the decision and the slot the same act.
     *
     * It becomes `sent` or `failed` once the transport answers, and a worker that dies in between leaves it
     * `reserved` — which the sweep expires, so a crash costs one slot for one lease rather than for ever.
     *
     * The column has no check constraint, so this needed no migration.
     */
    @Property({ type: 'text', default: 'sent' })
    status!: 'sent' | 'suppressed' | 'failed' | 'reserved';
    @Property({ name: 'suppression_reason', type: 'text', nullable: true })
    suppressionReason?: string | null;
    @Property({ name: 'sent_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    sentAt!: Date;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
/**
 * What happened to a message after it left: delivered, opened, clicked, bounced.
 *
 * Append-only and keyed to the SEND rather than to the person. That is the whole privacy stance of
 * this table: it deliberately stores no IP address and no user agent, because the question it exists
 * to answer — did this campaign work — never needs them, and a marketing module that quietly builds
 * a device-and-location log of every recipient is a liability nobody asked for.
 *
 * `send_id` is resolved when the event arrives and stays nullable: the tracking token identifies the
 * run and step, which exist before the send row is written, so an event can never be lost merely
 * because it arrived in an unexpected order.
 */
@Entity({ tableName: 'marketing_message_send_events' })
@Index({ name: 'mkt_send_events_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId', 'type'] })
@Index({ name: 'mkt_send_events_run_step_idx', properties: ['tenantId', 'organizationId', 'runId', 'stepId'] })
@Index({ name: 'mkt_send_events_send_idx', properties: ['sendId', 'type'] })
export class MarketingMessageSendEvent {
    [OptionalProps]?: 'occurredAt' | 'createdAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'run_id', type: 'uuid' })
    runId!: string;
    @Property({ name: 'step_id', type: 'text' })
    stepId!: string;
    /** The send this belongs to, once one has been recorded. */
    @Property({ name: 'send_id', type: 'uuid', nullable: true })
    sendId?: string | null;
    @Property({ type: 'text' })
    type!: 'delivered' | 'opened' | 'clicked' | 'bounced';
    /**
     * The link a click went to. Truncated on write, because it is an author-authored URL and this
     * column is not the place to discover how long one can be.
     */
    @Property({ name: 'link_url', type: 'text', nullable: true })
    linkUrl?: string | null;
    @Property({ name: 'occurred_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    occurredAt!: Date;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
/**
 * One award or deduction of lead-score points, as a LEDGER rather than a running total.
 *
 * A total in a column would have to be incremented, and an increment is the one write that cannot be
 * made idempotent by retrying it: a step that awards 10 points and is redelivered would award 20.
 * Entries are keyed by the run and step that produced them, so the second attempt collides instead of
 * double-counting, and the score is `sum(points)` — the same shape as the order aggregates the
 * subject document already computes, which means the audience narrowing can push it down for free.
 *
 * The ledger also answers "why does this customer have 40 points", which a total never can.
 */
@Entity({ tableName: 'marketing_customer_score_entries' })
@Index({ name: 'mkt_score_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
@Index({ name: 'mkt_score_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
/**
 * One entry per (run, step), enforced by the database.
 *
 * Partial, because a manual adjustment has no run and several of them are legitimate; a check in code
 * could not hold, since two workers handed the same redelivered job would both read "not awarded yet".
 */
@Index({
    name: 'marketing_score_entry_step_uniq',
    expression: 'create unique index "marketing_score_entry_step_uniq" on "marketing_customer_score_entries" ("tenant_id", "organization_id", "run_id", "step_id") where run_id is not null',
})
/**
 * One rule entry per position in a subject's rule history, enforced by the database.
 *
 * A score rule writes the DIFFERENCE between what the rules award now and what they awarded before, and two
 * evaluations of the same customer that overlap would both read the same "before" and both write the same
 * difference. Numbering rule entries per subject makes the second one collide instead: both claim the same next
 * number, and only one can have it.
 */
@Index({
    name: 'marketing_score_entry_rule_seq_uniq',
    expression: 'create unique index "marketing_score_entry_rule_seq_uniq" on "marketing_customer_score_entries" ("tenant_id", "organization_id", "subject_entity_id", "rule_sequence") where rule_sequence is not null',
})
export class MarketingCustomerScoreEntry {
    [OptionalProps]?: 'occurredAt' | 'createdAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /**
     * Null only after an erasure, which unlinks the entry and keeps its points in the totals.
     *
     * It was NOT NULL while erasure already nulled it, so erasing anybody who had ever scored failed with a
     * constraint violation — found the day score rules made scored customers common.
     */
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    /** Signed: a campaign can deduct points as well as award them. */
    @Property({ type: 'integer' })
    points!: number;
    /** Why, in the author's words. Shown in the customer profile, never interpreted. */
    @Property({ type: 'text', nullable: true })
    reason?: string | null;
    @Property({ type: 'text' })
    source!: 'campaign' | 'manual' | 'rule';
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ name: 'run_id', type: 'uuid', nullable: true })
    runId?: string | null;
    @Property({ name: 'step_id', type: 'text', nullable: true })
    stepId?: string | null;
    /** Set only on `rule` entries: their position in this subject's rule history. See the index above. */
    @Property({ name: 'rule_sequence', type: 'integer', nullable: true })
    ruleSequence?: number | null;
    @Property({ name: 'occurred_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    occurredAt!: Date;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
/**
 * Whether a customer wants marketing on a channel.
 *
 * One row per (customer, channel) with the current state, plus the reason and where it came from. A
 * LEDGER was considered and rejected here, unlike the score: what a send gate needs is the current
 * answer, the legal requirement is to honour it immediately, and an append-only history would put the
 * authoritative answer behind an aggregate on the hottest path in the module. The audit trail that a
 * regulator asks for is the separate consent log below, which is append-only.
 *
 * Absence means "never said" — which this module treats as permitted, because the platform has no
 * global consent model to inherit from and inventing an opt-in default here would silently disable
 * every campaign on every existing installation. That decision is stated in the spec rather than
 * hidden in a column default.
 */
@Entity({ tableName: 'marketing_consents' })
@Index({
    name: 'marketing_consents_subject_channel_null_uq',
    expression: 'create unique index "marketing_consents_subject_channel_null_uq" on "marketing_consents" ("tenant_id", "organization_id", "subject_entity_id", "channel") where sales_channel_id is null',
})
@Index({
    name: 'marketing_consents_subject_channel_brand_uq',
    expression: 'create unique index "marketing_consents_subject_channel_brand_uq" on "marketing_consents" ("tenant_id", "organization_id", "subject_entity_id", "channel", "sales_channel_id") where sales_channel_id is not null',
})
export class MarketingConsent {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'salesChannelId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ type: 'text' })
    channel!: 'email' | 'sms' | 'push' | 'portal' | 'ads' | 'whatsapp' | 'web_push';
    @Property({ type: 'text' })
    state!: 'subscribed' | 'unsubscribed';
    /** What the customer said, or what an operator recorded. Never interpreted. */
    @Property({ type: 'text', nullable: true })
    reason?: string | null;
    /** How it was decided: the customer clicked, an operator set it, or an import brought it. */
    @Property({ type: 'text' })
    source!: 'customer' | 'operator' | 'import';
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
/**
 * Append-only record of every consent change.
 *
 * Separate from the state above because the two answer different questions and have opposite access
 * patterns: the gate needs one current row per send, a regulator needs the whole history and never in a
 * hurry. Keeping them together would mean either an aggregate on the send path or a history that can be
 * overwritten — and a consent audit trail that can be overwritten is not an audit trail.
 */
@Entity({ tableName: 'marketing_consent_events' })
@Index({ name: 'mkt_consent_events_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
export class MarketingConsentEvent {
    [OptionalProps]?: 'occurredAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ type: 'text' })
    channel!: 'email' | 'sms' | 'push' | 'portal' | 'ads' | 'whatsapp' | 'web_push';
    @Property({ type: 'text' })
    state!: 'subscribed' | 'unsubscribed';
    @Property({ type: 'text', nullable: true })
    reason?: string | null;
    @Property({ type: 'text' })
    source!: 'customer' | 'operator' | 'import';
    /** The campaign whose message prompted the change, when there was one. */
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ name: 'occurred_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    occurredAt!: Date;
}
/**
 * One NPS question put to one customer, and their answer if it came.
 *
 * The row is created when the question is SENT rather than when it is answered, so an unanswered survey is
 * visible: a response rate you cannot see is a response rate you will quietly assume is fine. Keyed by the
 * run and step that asked, which is what makes a retried step reuse the row instead of asking twice.
 */
@Entity({ tableName: 'marketing_survey_prompts' })
@Unique({ name: 'marketing_survey_prompts_step_uniq', properties: ['tenantId', 'organizationId', 'runId', 'stepId'] })
@Index({ name: 'mkt_survey_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
@Index({ name: 'mkt_survey_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
export class MarketingSurveyPrompt {
    [OptionalProps]?: 'askedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'run_id', type: 'uuid' })
    runId!: string;
    @Property({ name: 'step_id', type: 'text' })
    stepId!: string;
    /** The question as the author wrote it, kept so a later answer can be read in context. */
    @Property({ type: 'text' })
    question!: string;
    /** 0–10, or null while unanswered. */
    @Property({ type: 'integer', nullable: true })
    score?: number | null;
    /** Whatever the customer chose to add. Never interpreted, and never required. */
    @Property({ type: 'text', nullable: true })
    comment?: string | null;
    @Property({ name: 'asked_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    askedAt!: Date;
    /**
     * When the message carrying the scale actually left, as distinct from when the row was written.
     *
     * The row is written first, so that an answer always has somewhere to land. That made the row itself the
     * idempotency key, and a send that failed after it was written could never be retried: the next attempt saw
     * "already asked" and reported success, leaving a survey nobody was ever invited to answer. This column is
     * what separates "we intend to ask" from "we asked".
     */
    @Property({ name: 'sent_at', type: Date, nullable: true })
    sentAt?: Date | null;
    @Property({ name: 'answered_at', type: Date, nullable: true })
    answeredAt?: Date | null;
}
/**
 * A named piece of HTML an author can reuse across messages.
 *
 * The point is that a footer, a logo header or a seasonal banner lives in ONE place: a shop that edits its
 * address in fourteen campaigns will get it wrong in at least one of them.
 *
 * `html` is trusted author content, at exactly the same trust level as a campaign's own body — both are
 * written by somebody holding `campaigns.manage`, and both are inserted unescaped. That is why this entity
 * is behind that permission and why a block is never built from customer input.
 */
@Entity({ tableName: 'marketing_content_blocks' })
/**
 * Unique among LIVE blocks only.
 *
 * A plain unique constraint would burn a key on deletion: remove a footer by mistake and the word `footer`
 * is unusable for that tenant forever, with a duplicate-key error as the only explanation.
 */
@Index({
    name: 'marketing_content_blocks_key_uniq',
    expression: 'create unique index "marketing_content_blocks_key_uniq" on "marketing_content_blocks" ("tenant_id", "organization_id", "key") where deleted_at is null',
})
@Index({ name: 'mkt_content_blocks_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
export class MarketingContentBlock {
    [OptionalProps]?: 'createdAt' | 'updatedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /** What an author types in a message: `{{block:footer}}`. Slug-shaped so it is safe in that syntax. */
    @Property({ type: 'text' })
    key!: string;
    @Property({ type: 'text' })
    name!: string;
    @Property({ type: 'text' })
    html!: string;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    /** Carries the optimistic lock: two people editing the shared footer must collide, not overwrite. */
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
}
/**
 * A signed URL that lets something outside the platform start one campaign.
 *
 * The TOKEN is not stored — it is an HMAC over this row's id, so the URL can always be shown again and a
 * copy of the database yields nothing usable without the secret. Revocation is a column, checked on every
 * receipt, which is the part a derived token cannot do on its own.
 */
@Entity({ tableName: 'marketing_inbound_hooks' })
@Index({ name: 'mkt_inbound_hooks_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
@Index({ name: 'mkt_inbound_hooks_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
export class MarketingInboundHook {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'receivedCount';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /** The campaign this hook enrols into. A hook without one could not do anything. */
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ type: 'text' })
    name!: string;
    /** Set to stop accepting posts without losing the record of what the hook did. */
    @Property({ name: 'revoked_at', type: Date, nullable: true })
    revokedAt?: Date | null;
    /** Two counters, because "it is configured" and "it is being used" are different questions. */
    @Property({ name: 'received_count', type: 'int', default: 0 })
    receivedCount!: number;
    @Property({ name: 'last_received_at', type: Date, nullable: true })
    lastReceivedAt?: Date | null;
    /**
     * Why the last post did not identify anybody, for the admin screen.
     *
     * The endpoint itself answers the same thing to every caller — a public URL must not become an
     * address-existence oracle — so this column is where an integrator's debugging actually happens.
     */
    @Property({ name: 'last_outcome', type: 'text', nullable: true })
    lastOutcome?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
}
/**
 * What a campaign looked like after each save.
 *
 * Two jobs in one table, because they are the same data: the audit trail of who changed a campaign and
 * when, and the versions an author can go back to. Storing the state AFTER each save rather than before
 * means version 1 is the first save rather than a gap, and a restore is just another save.
 */
@Entity({ tableName: 'marketing_campaign_revisions' })
@Unique({ name: 'marketing_revisions_version_uniq', properties: ['tenantId', 'organizationId', 'campaignId', 'version'] })
@Index({ name: 'mkt_revisions_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
export class MarketingCampaignRevision {
    [OptionalProps]?: 'createdAt' | 'origin' | 'reviewedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    /** Monotonic per campaign, so "version 4" means something to a person reading a list. */
    @Property({ type: 'int' })
    version!: number;
    @Property({ type: 'text' })
    name!: string;
    @Property({ type: 'json' })
    definition!: Record<string, unknown>;
    /** Triggers live in their own table, so a restorable snapshot has to carry them too. */
    @Property({ type: 'json' })
    triggers!: unknown[];
    /**
     * Who saved it. Nullable because a save can come from a command with no user — a restore run by a
     * scheduled task, or an API key — and inventing an actor would be worse than admitting none.
     */
    @Property({ name: 'actor_id', type: 'text', nullable: true })
    actorId?: string | null;
    /** What kind of save this was: an edit, or a restore of an earlier version. */
    @Property({ type: 'text' })
    note!: string;
    /** Copied from the campaign at save time so a revision can show the AI/MCP badge on its own. */
    @Property({ type: 'text', nullable: true })
    origin?: 'ai' | 'mcp' | null;
    @Property({ name: 'reviewed_at', type: Date, nullable: true })
    reviewedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
/**
 * One execution of a background job, with the numbers it produced.
 *
 * The question this answers is the morning-after one: did the sweep run at all, how many customers did it
 * look at, and how many did it enrol. Counters are jsonb because each job counts different things and a
 * column per counter would be a migration per job.
 */
@Entity({ tableName: 'marketing_job_runs' })
@Index({ name: 'mkt_job_runs_kind_idx', properties: ['tenantId', 'organizationId', 'kind', 'startedAt'] })
export class MarketingJobRun {
    [OptionalProps]?: 'startedAt' | 'status';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /** `sweep`, `due_runs`, `dispatch` — a string rather than an enum so a new job needs no migration. */
    @Property({ type: 'text' })
    kind!: string;
    /** Set when the job was about one campaign, which the sweep is and the due-run scan is not. */
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ name: 'started_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    startedAt!: Date;
    @Property({ name: 'finished_at', type: Date, nullable: true })
    finishedAt?: Date | null;
    /** `running` until it ends, so a job that never finished is visible as exactly that. */
    @Property({ type: 'text', default: 'running' })
    status!: string;
    @Property({ type: 'json', nullable: true })
    counters?: Record<string, number> | null;
    /** Already redacted by the caller where it could name a recipient. */
    @Property({ type: 'text', nullable: true })
    error?: string | null;
}
/**
 * One POST that reached an inbound hook, body and all.
 *
 * The hook row carries three counters — how many came, when the last one did, how it ended — which answers
 * "is anything arriving" and nothing else. When a partner says they sent it and no campaign ran, the counters
 * cannot settle the argument: there is no record of WHAT arrived.
 *
 * **This table deliberately keeps a third party's raw body**, which is the opposite of what
 * `MarketingDispatchDeadLetter` does, and the departure is the whole point of the table. Three things follow
 * from it and are not optional: the retention window is a week rather than the thirty days the redacted logs
 * get (`lib/inbound-requests.ts`), erasure DELETES these rows instead of unlinking them, because nulling
 * `subjectEntityId` would leave the address sitting in `body` (`lib/gdpr.ts`), and the screen that reads it is
 * gated on managing campaigns rather than viewing them.
 */
@Entity({ tableName: 'marketing_inbound_requests' })
@Index({ name: 'mkt_inbound_requests_hook_idx', properties: ['tenantId', 'organizationId', 'hookId', 'receivedAt'] })
@Index({ name: 'mkt_inbound_requests_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
export class MarketingInboundRequest {
    [OptionalProps]?: 'receivedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /** The hook the token named. An id, not a relation: modules do not own each other's rows. */
    @Property({ name: 'hook_id', type: 'uuid' })
    hookId!: string;
    /** Null when the payload named nobody this installation knows — which is an outcome, not a failure. */
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    /** `started`, `no_subject`, `revoked`, `invalid_json`, `too_large`. Text so a new outcome needs no migration. */
    @Property({ type: 'text' })
    outcome!: string;
    /**
     * What the partner posted, whole.
     *
     * Null when there was nothing parseable to keep — a malformed body is recorded as having arrived and as
     * having been refused, which is what somebody debugging needs, without storing the broken text itself.
     */
    @Property({ type: 'json', nullable: true })
    body?: Record<string, unknown> | null;
    /** The size as received, so a refused or unparseable body still says how much turned up. */
    @Property({ name: 'body_bytes', type: 'integer' })
    bodyBytes!: number;
    @Property({ name: 'received_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    receivedAt!: Date;
}
/**
 * One customer's referral code.
 *
 * One live code per customer, not per campaign: a person hands out their code, and a second code for the same
 * person would split the credit for the same word of mouth. Unique among LIVE rows so a revoked code's
 * characters are not burnt forever.
 */
@Entity({ tableName: 'marketing_referral_codes' })
@Index({
    name: 'marketing_referral_code_uniq',
    expression: 'create unique index "marketing_referral_code_uniq" on "marketing_referral_codes" ("tenant_id", "organization_id", "code") where deleted_at is null',
})
@Index({
    name: 'marketing_referral_referrer_uniq',
    expression: 'create unique index "marketing_referral_referrer_uniq" on "marketing_referral_codes" ("tenant_id", "organization_id", "referrer_entity_id") where deleted_at is null',
})
export class MarketingReferralCode {
    [OptionalProps]?: 'createdAt' | 'updatedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /**
     * The customer who shares it, and who the conversion event is about.
     *
     * NULLABLE because erasure unlinks rather than deletes: the redemption counts a referrer was paid on must
     * stay true after the referred person exercises their right to be forgotten, and vice versa. A live code
     * always has one — erasure retires the code in the same statement that clears it.
     */
    @Property({ name: 'referrer_entity_id', type: 'uuid', nullable: true })
    referrerEntityId?: string | null;
    @Property({ type: 'text' })
    code!: string;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
}
/**
 * One person arriving on somebody else's code, and what became of it.
 *
 * Two stages, because a referral is claimed before it is worth anything: `pending` when the code was entered,
 * `converted` when that person placed their first order. The trigger fires on the second, which is the only
 * one a shop should pay a reward for.
 *
 * Unique per referred customer among live rows: being referred is something that happens to a person once,
 * and a second claim would let somebody collect twice for the same arrival.
 */
@Entity({ tableName: 'marketing_referral_redemptions' })
@Index({
    name: 'marketing_referral_referred_uniq',
    expression: 'create unique index "marketing_referral_referred_uniq" on "marketing_referral_redemptions" ("tenant_id", "organization_id", "referred_entity_id")',
})
@Index({ name: 'mkt_referral_redemptions_code_idx', properties: ['tenantId', 'organizationId', 'codeId'] })
@Index({ name: 'mkt_referral_redemptions_status_idx', properties: ['tenantId', 'organizationId', 'status'] })
export class MarketingReferralRedemption {
    [OptionalProps]?: 'createdAt' | 'status';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'code_id', type: 'uuid' })
    codeId!: string;
    /** Denormalised from the code so a conversion needs one read, not two. Nullable for erasure — see the code. */
    @Property({ name: 'referrer_entity_id', type: 'uuid', nullable: true })
    referrerEntityId?: string | null;
    @Property({ name: 'referred_entity_id', type: 'uuid', nullable: true })
    referredEntityId?: string | null;
    /** `pending` until the referred customer orders, then `converted`. */
    @Property({ type: 'text', default: 'pending' })
    status!: string;
    /** The order that converted it, so the reward can be traced to a real purchase. */
    @Property({ name: 'order_id', type: 'uuid', nullable: true })
    orderId?: string | null;
    /** What that order was worth, kept as text like every other money value read from sales. */
    @Property({ name: 'order_total', type: 'text', nullable: true })
    orderTotal?: string | null;
    @Property({ name: 'converted_at', type: Date, nullable: true })
    convertedAt?: Date | null;
    @Property({ name: 'reward_status', type: 'text', nullable: true })
    rewardStatus?: string | null;
    @Property({ name: 'referred_coupon_code', type: 'text', nullable: true })
    referredCouponCode?: string | null;
    @Property({ name: 'referrer_coupon_code', type: 'text', nullable: true })
    referrerCouponCode?: string | null;
    @Property({ name: 'fraud_reason', type: 'text', nullable: true })
    fraudReason?: string | null;
    @Property({ name: 'hold_until', type: Date, nullable: true })
    holdUntil?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
/**
 * A named audience expression, reusable across campaigns.
 *
 * The expression is the SAME `business_rules` condition tree a campaign audience uses — there is no second
 * condition language here, and that is the whole reason a segment is cheap: membership is already computable
 * for any subject document, and narrowing already knows how to push down the parts it can.
 */
@Entity({ tableName: 'marketing_segments' })
@Index({
    name: 'marketing_segments_slug_uniq',
    expression: 'create unique index "marketing_segments_slug_uniq" on "marketing_segments" ("tenant_id", "organization_id", "slug") where deleted_at is null',
})
@Index({ name: 'mkt_segments_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
export class MarketingSegment {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'origin' | 'reviewedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /** What an audience references: `segments CONTAINS 'lapsed-vip'`. Immutable once saved. */
    @Property({ type: 'text' })
    slug!: string;
    @Property({ type: 'text' })
    name!: string;
    @Property({ type: 'text', nullable: true })
    description?: string | null;
    /** A `ConditionExpression`; null means "everybody", which is a legitimate if unusual segment. */
    @Property({ type: 'json', nullable: true })
    expression?: Record<string, unknown> | null;
    @Property({ type: 'text', nullable: true })
    origin?: 'ai' | 'mcp' | null;
    @Property({ name: 'reviewed_at', type: Date, nullable: true })
    reviewedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
}
/**
 * How big a segment was, on a day.
 *
 * A segment's definition is fixed and its membership is not, so "how many people are in it" is only ever an
 * answer about a moment. One row per segment per day is enough to see a trend — the question this answers is
 * "is the lapsed-customer segment growing", and that is not a question with an hourly answer.
 */
@Entity({ tableName: 'marketing_segment_snapshots' })
@Unique({ name: 'marketing_segment_snapshot_day_uniq', properties: ['tenantId', 'organizationId', 'segmentId', 'day'] })
@Index({ name: 'mkt_segment_snapshots_idx', properties: ['tenantId', 'organizationId', 'segmentId', 'day'] })
export class MarketingSegmentSnapshot {
    [OptionalProps]?: 'takenAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'segment_id', type: 'uuid' })
    segmentId!: string;
    /** The calendar day, as `YYYY-MM-DD`, which is what makes one-per-day enforceable by an index. */
    @Property({ type: 'text' })
    day!: string;
    @Property({ type: 'int' })
    size!: number;
    /**
     * Whether that number was the whole population or a bounded sample.
     *
     * Stored with the number, because a series that mixes exact counts and sampled ones without saying so is a
     * chart that lies about a trend.
     */
    @Property({ type: 'text' })
    qualifier!: string;
    @Property({ name: 'taken_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    takenAt!: Date;
}
/**
 * A customer waiting for a product to get cheaper.
 *
 * The highest-intent signal a shop gets: somebody has told you exactly what they want and what would make
 * them buy. Keyed on the SKU rather than a catalogue id, for the same reason the order-line snapshot is —
 * a SKU is what a customer, an importer and a feed all agree on, and it survives a product being replaced.
 *
 * `watchedPriceGross` is the price when the watch started (or when the customer was last told), so a drop is
 * measured against what THEY last saw. Measuring against an all-time low would tell somebody a price
 * dropped when it had only returned to where they first met it.
 */
@Entity({ tableName: 'marketing_product_watches' })
@Index({
    name: 'marketing_product_watch_uniq',
    expression: 'create unique index "marketing_product_watch_uniq" on "marketing_product_watches" ("tenant_id", "organization_id", "subject_entity_id", "sku", "watch_kind") where deleted_at is null',
})
@Index({ name: 'mkt_product_watches_sku_idx', properties: ['tenantId', 'organizationId', 'sku'] })
@Index({ name: 'mkt_watch_rotation_idx', properties: ['tenantId', 'organizationId', 'lastScannedAt'] })
@Index({ name: 'mkt_product_watches_kind_idx', properties: ['tenantId', 'organizationId', 'watchKind', 'batchStatus'] })
export class MarketingProductWatch {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'notifiedCount' | 'lastScannedAt' | 'watchKind' | 'batchStatus';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /** The customer who is waiting, and the subject of the campaign the drop starts. */
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ type: 'text' })
    sku!: string;
    /** `price_drop` keeps the v0.4 watch; `back_in_stock` waits for availability rather than a cheaper price. */
    @Property({ name: 'watch_kind', type: 'text', default: 'price_drop' })
    watchKind: 'price_drop' | 'back_in_stock' = 'price_drop';
    @Property({ name: 'warehouse_id', type: 'uuid', nullable: true })
    warehouseId?: string | null;
    @Property({ name: 'catalog_product_id', type: 'uuid', nullable: true })
    catalogProductId?: string | null;
    @Property({ name: 'catalog_variant_id', type: 'uuid', nullable: true })
    catalogVariantId?: string | null;
    @Property({ name: 'batch_status', type: 'text', default: 'pending' })
    batchStatus: 'pending' | 'batch_sent' | 'restocked_oos' | 'expired' = 'pending';
    @Property({ name: 'currency_code', type: 'text' })
    currencyCode!: string;
    /**
     * The price this customer last saw, as text.
     *
     * Money from the catalogue is `numeric` mapped to string everywhere else in this codebase; storing it as a
     * float here to save a parse would introduce the one rounding class of bug nobody finds until a customer
     * is told about a one-cent drop.
     */
    @Property({ name: 'watched_price_gross', type: 'text', nullable: true })
    watchedPriceGross?: string | null;
    @Property({ name: 'notified_at', type: Date, nullable: true })
    notifiedAt?: Date | null;
    /**
     * When the scan last LOOKED at this watch, whether or not it fired.
     *
     * The scan is capped per tick, and it used to take the oldest rows by creation — so on an installation with
     * more watches than the cap, everything past it was never looked at once. Ordering by this instead, nulls
     * first, turns the cap into a rotation: a watch waits its turn rather than waiting for ever.
     */
    @Property({ name: 'last_scanned_at', type: Date, nullable: true })
    lastScannedAt?: Date | null;
    /** How many times this watch has fired, which is what makes an unwanted repeat visible. */
    @Property({ name: 'notified_count', type: 'int', default: 0 })
    notifiedCount!: number;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
}
/**
 * What the recipient asked for themselves.
 *
 * Separate from consent, which is permission, and from the campaign's send policy, which is the shop being
 * careful. This is a person saying "less often" or "not until March" — the middle ground whose absence is why
 * people unsubscribe instead.
 */
@Entity({ tableName: 'marketing_contact_preferences' })
@Unique({ name: 'marketing_contact_preference_uniq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
export class MarketingContactPreference {
    [OptionalProps]?: 'createdAt' | 'updatedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    /** Their own ceiling, messages per week. Null when they have expressed none. */
    @Property({ name: 'max_per_week', type: 'int', nullable: true })
    maxPerWeek?: number | null;
    /** "Not until then". A pause defers messages; it is not an unsubscribe. */
    @Property({ name: 'paused_until', type: Date, nullable: true })
    pausedUntil?: Date | null;
    /**
     * The language they want to be written to in.
     *
     * Kept HERE rather than on the customer record, because the platform has no language field on a customer and
     * adding one would be a change to the customers module for a marketing need. A locale the person chose
     * themselves is also the only one worth trusting — a guess from an address is how people get emailed in the
     * language of the country they happen to live in.
     */
    @Property({ type: 'text', nullable: true })
    locale?: string | null;
    /**
     * Where the preference came from — `portal` when the customer set it themselves.
     *
     * Worth recording for the same reason consent records its source: "provably first-party" is a claim somebody
     * may have to substantiate, and a preference set by an operator is a different fact.
     */
    @Property({ type: 'text' })
    source!: string;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'consent_portal', type: 'text', nullable: true })
    consentPortal?: string | null;
    @Property({ name: 'snoozed_until', type: Date, nullable: true })
    snoozedUntil?: Date | null;
    @Property({ name: 'preferred_locale', type: 'text', nullable: true })
    preferredLocale?: string | null;
    @Property({ name: 'subscribed_topic_list_ids', type: 'jsonb', nullable: true })
    subscribedTopicListIds?: string[] | null;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
}
/**
 * The quintile and percentile cut points RFM is scored against, one row per tenant and organization.
 *
 * **Why a table and not a computation.** RFM only means something relative to the shop — a 5 for recency is
 * "in the most recent fifth of THIS shop's buyers" — and that requires a percentile over every buyer. Running
 * that per dispatch would put a full-table aggregate in the hot path of every send, so the sweep computes it
 * once a day and everything else reads this row.
 *
 * A single jsonb column rather than a column per dimension: the shape will grow (a shop will eventually want
 * RFM over a window rather than over all time), and the authored campaign graph is stored the same way for the
 * same reason. `buyer_count` is a column because it is the one value a reader checks before trusting the rest.
 */
@Entity({ tableName: 'marketing_value_boundaries' })
@Unique({ name: 'mkt_value_boundaries_scope_uq', properties: ['tenantId', 'organizationId'] })
export class MarketingValueBoundaries {
    [OptionalProps]?: 'createdAt' | 'updatedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    /** Cut points per dimension — see `lib/engine/rfm.ts` for the shape and what each one means. */
    @Property({ type: 'jsonb' })
    boundaries!: Record<string, unknown>;
    /** How many buyers they were computed over. Below `MINIMUM_BUYERS_FOR_RFM` nothing is scored at all. */
    @Property({ name: 'buyer_count', type: 'int', default: 0 })
    buyerCount: number = 0;
    @Property({ name: 'computed_at', type: Date, defaultRaw: 'now()' })
    computedAt!: Date;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
/**
 * Points for who a customer IS, rather than for what a campaign did to them.
 *
 * The condition is the same `business_rules` expression a segment holds, so a rule can say anything an audience
 * can — country, tags, order totals, NPS — with no second condition language. It may not read `score` (its own
 * points would feed back into it) or `segments` (a segment may itself be defined on score).
 *
 * What a customer's rules award is kept in the score ledger as `rule` entries, one per change, so the ledger still
 * answers "why does this customer have 40 points".
 */
@Entity({ tableName: 'marketing_score_rules' })
@Index({ name: 'mkt_score_rules_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
export class MarketingScoreRule {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'isEnabled';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ type: 'text' })
    name!: string;
    @Property({ type: 'text', nullable: true })
    description?: string | null;
    /** A `ConditionExpression`; null matches everybody, which is how a baseline award is written. */
    @Property({ type: 'json', nullable: true })
    expression?: Record<string, unknown> | null;
    /** Signed and never zero: a rule can deduct as well as award. */
    @Property({ type: 'integer' })
    points!: number;
    @Property({ name: 'is_enabled', type: 'boolean', default: true })
    isEnabled: boolean = true;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
}
/**
 * That a person's marketing data was erased, and when.
 *
 * Erasure unlinks every row rather than deleting it, so without this nothing records that it happened — and a
 * process that derives data from the customer record, like score rules, would quietly start building a profile
 * again for somebody who asked to be forgotten. Kept for the reason the consent record is kept: forgetting the
 * request is how it gets undone. It holds the id and a date, nothing else, and once the platform deletes the
 * customer row the id points at nobody.
 */
@Entity({ tableName: 'marketing_subject_erasures' })
@Unique({ name: 'marketing_subject_erasures_subject_uniq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
export class MarketingSubjectErasure {
    [OptionalProps]?: 'erasedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ name: 'erased_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    erasedAt!: Date;
}
/**
 * Blind index from a normalised email HMAC to the customer it belongs to.
 *
 * The platform helper that looks an address up decrypts at most 500 people. This table is the
 * module's own answer: the address is never stored, only a keyed HMAC, and erasure unlinks the
 * subject rather than deleting the row.
 */
@Entity({ tableName: 'marketing_email_index' })
@Unique({
    name: 'marketing_email_index_subject_uq',
    properties: ['tenantId', 'organizationId', 'emailHmac', 'subjectEntityId'],
})
@Index({ name: 'marketing_email_index_hmac_idx', properties: ['tenantId', 'organizationId', 'emailHmac'] })
export class MarketingEmailIndex {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'subjectEntityId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'email_hmac', type: 'text' })
    emailHmac!: string;
    /** Null after erasure. The HMAC row stays so the unlink is visible and a re-link is a new row. */
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
/** One brand kit per tenant and organization. The compiler reads it when a block does not override it. */
@Entity({ tableName: 'marketing_brand_kits' })
@Index({
    name: 'marketing_brand_kits_scope_null_uq',
    expression: 'create unique index "marketing_brand_kits_scope_null_uq" on "marketing_brand_kits" ("tenant_id", "organization_id") where sales_channel_id is null',
})
@Index({
    name: 'marketing_brand_kits_scope_channel_uq',
    expression: 'create unique index "marketing_brand_kits_scope_channel_uq" on "marketing_brand_kits" ("tenant_id", "organization_id", "sales_channel_id") where sales_channel_id is not null',
})
export class MarketingBrandKit {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'logoUrl' | 'logoAlt' | 'logoWidthPx' | 'salesChannelId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    /** The whole kit, in the shape `brandKitSchema` validates. One jsonb so the UX contract can grow. */
    @Property({ type: 'jsonb' })
    kit!: Record<string, unknown>;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
/**
 * A run parked on `wait_for_event`.
 *
 * Indexed by the event and the subject so an incoming event wakes the run in one lookup instead of
 * scanning every parked journey. The resume worker fires the timeout branch when `timeout_at` passes
 * and the row is still `waiting`.
 */
@Entity({ tableName: 'marketing_run_waits' })
@Unique({ name: 'marketing_run_waits_step_uq', properties: ['tenantId', 'organizationId', 'runId', 'stepId'] })
@Index({ name: 'marketing_run_waits_event_idx', properties: ['tenantId', 'organizationId', 'eventId', 'subjectEntityId', 'status'] })
@Index({ name: 'marketing_run_waits_run_idx', properties: ['tenantId', 'organizationId', 'runId', 'status'] })
@Index({ name: 'marketing_run_waits_timeout_idx', properties: ['status', 'timeoutAt'] })
export class MarketingRunWait {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'subjectEntityId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'run_id', type: 'uuid' })
    runId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ name: 'event_id', type: 'text' })
    eventId!: string;
    @Property({ name: 'step_id', type: 'text' })
    stepId!: string;
    @Property({ name: 'timeout_at', type: Date })
    timeoutAt!: Date;
    @Property({ type: 'text', default: 'waiting' })
    status!: 'waiting' | 'matched' | 'timed_out';
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
/**
 * A saved email document.
 *
 * Starter templates live in code (`lib/email/starter-templates.ts`). A row here is one a tenant
 * saved, including a copy of a starter. `key` is null for a freeform template and set when it was
 * saved from a starter, and it is not editable after create.
 */
@Entity({ tableName: 'marketing_email_templates' })
@Index({ name: 'marketing_email_templates_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
export class MarketingEmailTemplate {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'deletedAt' | 'key' | 'origin' | 'reviewedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    name!: string;
    /** Starter key this was saved from, when it was. Not a second identity. */
    @Property({ type: 'text', nullable: true })
    key?: string | null;
    @Property({ type: 'jsonb' })
    document!: Record<string, unknown>;
    @Property({ type: 'text', nullable: true })
    origin?: 'ai' | 'mcp' | null;
    @Property({ name: 'reviewed_at', type: Date, nullable: true })
    reviewedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
}
@Entity({ tableName: 'marketing_static_lists' })
@Index({ name: 'marketing_static_lists_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
export class MarketingStaticList {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'deletedAt' | 'memberCount' | 'origin' | 'source';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    name!: string;
    @Property({ type: 'text', nullable: true })
    description?: string | null;
    @Property({ type: 'text', default: 'manual' })
    source: string = 'manual';
    @Property({ name: 'member_count', type: 'integer', default: 0 })
    memberCount: number = 0;
    @Property({ type: 'text', nullable: true })
    origin?: 'ai' | 'mcp' | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
    @Property({ name: 'deleted_at', type: Date, nullable: true })
    deletedAt?: Date | null;
}
@Entity({ tableName: 'marketing_static_list_members' })
@Unique({ name: 'marketing_static_list_members_email_uq', properties: ['tenantId', 'organizationId', 'listId', 'normalizedEmailHash'] })
@Index({ name: 'marketing_static_list_members_list_idx', properties: ['tenantId', 'organizationId', 'listId'] })
export class MarketingStaticListMember {
    [OptionalProps]?: 'addedAt' | 'contactId' | 'consentSource';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'list_id', type: 'uuid' })
    listId!: string;
    @Property({ name: 'contact_id', type: 'uuid', nullable: true })
    contactId?: string | null;
    @Property({ type: 'text' })
    email!: string;
    @Property({ name: 'normalized_email_hash', type: 'text' })
    normalizedEmailHash!: string;
    @Property({ name: 'consent_status', type: 'text' })
    consentStatus!: 'subscribed' | 'pending' | 'unsubscribed';
    @Property({ name: 'consent_source', type: 'text', nullable: true })
    consentSource?: string | null;
    @Property({ name: 'added_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    addedAt!: Date;
}
@Entity({ tableName: 'marketing_forms' })
@Unique({ name: 'marketing_forms_slug_uq', properties: ['tenantId', 'organizationId', 'slug'] })
@Index({ name: 'marketing_forms_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
export class MarketingForm {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'origin' | 'doubleOptInEnabled' | 'reviewedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    slug!: string;
    @Property({ type: 'text' })
    title!: string;
    @Property({ type: 'text', nullable: true })
    description?: string | null;
    @Property({ type: 'jsonb' })
    fields: Record<string, unknown>[] = [];
    @Property({ name: 'consent_text', type: 'text', nullable: true })
    consentText?: string | null;
    @Property({ name: 'double_opt_in_enabled', type: 'boolean', default: true })
    doubleOptInEnabled: boolean = true;
    @Property({ name: 'confirmation_email_subject', type: 'text', nullable: true })
    confirmationEmailSubject?: string | null;
    @Property({ name: 'confirmation_email_document', type: 'jsonb', nullable: true })
    confirmationEmailDocument?: Record<string, unknown> | null;
    @Property({ name: 'thank_you_message', type: 'text', nullable: true })
    thankYouMessage?: string | null;
    @Property({ name: 'redirect_url', type: 'text', nullable: true })
    redirectUrl?: string | null;
    @Property({ name: 'static_list_id', type: 'uuid', nullable: true })
    staticListId?: string | null;
    @Property({ name: 'trigger_journey_id', type: 'uuid', nullable: true })
    triggerJourneyId?: string | null;
    @Property({ type: 'text', default: 'draft' })
    status: 'draft' | 'published' | 'archived' = 'draft';
    @Property({ type: 'text', nullable: true })
    origin?: 'ai' | 'mcp' | null;
    @Property({ name: 'reviewed_at', type: Date, nullable: true })
    reviewedAt?: Date | null;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_form_submissions' })
@Index({ name: 'marketing_form_submissions_form_idx', properties: ['tenantId', 'organizationId', 'formId'] })
export class MarketingFormSubmission {
    [OptionalProps]?: 'submittedAt' | 'status' | 'contactId' | 'confirmedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'form_id', type: 'uuid' })
    formId!: string;
    @Property({ type: 'text' })
    email!: string;
    @Property({ name: 'normalized_email_hash', type: 'text' })
    normalizedEmailHash!: string;
    @Property({ type: 'jsonb' })
    payload: Record<string, unknown> = {};
    @Property({ type: 'text', default: 'pending_doi' })
    status: 'pending_doi' | 'confirmed' | 'completed' | 'rejected' = 'pending_doi';
    @Property({ name: 'contact_id', type: 'uuid', nullable: true })
    contactId?: string | null;
    @Property({ name: 'ip_hash', type: 'text', nullable: true })
    ipHash?: string | null;
    @Property({ name: 'user_agent', type: 'text', nullable: true })
    userAgent?: string | null;
    @Property({ name: 'submitted_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    submittedAt!: Date;
    @Property({ name: 'confirmed_at', type: Date, nullable: true })
    confirmedAt?: Date | null;
}
@Entity({ tableName: 'marketing_doi_tokens' })
@Index({ name: 'marketing_doi_tokens_hash_idx', properties: ['tokenHash'] })
export class MarketingDoiToken {
    [OptionalProps]?: 'createdAt' | 'consumedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'submission_id', type: 'uuid' })
    submissionId!: string;
    @Property({ name: 'token_hash', type: 'text' })
    tokenHash!: string;
    @Property({ type: 'text' })
    email!: string;
    @Property({ name: 'expires_at', type: Date })
    expiresAt!: Date;
    @Property({ name: 'consumed_at', type: Date, nullable: true })
    consumedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_email_suppressions' })
@Unique({ name: 'marketing_email_suppressions_hash_uq', properties: ['tenantId', 'organizationId', 'emailHash'] })
export class MarketingEmailSuppression {
    [OptionalProps]?: 'createdAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'email_hash', type: 'text' })
    emailHash!: string;
    @Property({ type: 'text' })
    reason!: 'hard_bounce' | 'spam_complaint' | 'manual';
    @Property({ type: 'text' })
    source!: string;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_esp_events' })
@Unique({ name: 'marketing_esp_events_key_uq', properties: ['tenantId', 'organizationId', 'provider', 'eventKey'] })
export class MarketingEspEvent {
    [OptionalProps]?: 'createdAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    provider!: string;
    @Property({ name: 'event_key', type: 'text' })
    eventKey!: string;
    @Property({ type: 'text' })
    kind!: string;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_rfm_snapshots' })
@Unique({ name: 'marketing_rfm_snapshots_subject_uq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
@Index({ name: 'marketing_rfm_snapshots_changed_idx', properties: ['tenantId', 'organizationId', 'changedAt'] })
export class MarketingRfmSnapshot {
    [OptionalProps]?: 'changedAt' | 'previousGroup';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ name: 'previous_group', type: 'text', nullable: true })
    previousGroup?: string | null;
    @Property({ name: 'current_group', type: 'text' })
    currentGroup!: string;
    @Property({ name: 'changed_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    changedAt!: Date;
}
@Entity({ tableName: 'marketing_sales_reply_pauses' })
@Index({ name: 'marketing_sales_reply_pauses_run_idx', properties: ['tenantId', 'organizationId', 'runId'] })
@Index({ name: 'marketing_sales_reply_pauses_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'pausedAt'] })
export class MarketingSalesReplyPause {
    [OptionalProps]?: 'pausedAt' | 'reaction';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'run_id', type: 'uuid' })
    runId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ name: 'conversation_id', type: 'uuid', nullable: true })
    conversationId?: string | null;
    @Property({ name: 'message_id', type: 'uuid', nullable: true })
    messageId?: string | null;
    @Property({ name: 'channel_id', type: 'uuid', nullable: true })
    channelId?: string | null;
    @Property({ name: 'channel_type', type: 'text', nullable: true })
    channelType?: string | null;
    @Property({ name: 'message_url', type: 'text', nullable: true })
    messageUrl?: string | null;
    @Property({ name: 'paused_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    pausedAt!: Date;
    @Property({ name: 'resume_at', type: Date, nullable: true })
    resumeAt?: Date | null;
    @Property({ type: 'text', default: 'pause' })
    reaction: 'pause' | 'exit' = 'pause';
    @Property({ type: 'text', nullable: true })
    explain?: string | null;
    @Property({ name: 'resumed_at', type: Date, nullable: true })
    resumedAt?: Date | null;
}
@Entity({ tableName: 'marketing_issued_coupons' })
@Index({ name: 'marketing_issued_coupons_contact_idx', properties: ['tenantId', 'organizationId', 'contactId', 'campaignId'] })
@Unique({ name: 'marketing_issued_coupons_code_uq', properties: ['tenantId', 'organizationId', 'code'] })
export class MarketingIssuedCoupon {
    [OptionalProps]?: 'createdAt' | 'redeemedAt' | 'orderId' | 'discountAmount' | 'currencyCode';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'run_id', type: 'uuid', nullable: true })
    runId?: string | null;
    @Property({ name: 'contact_id', type: 'uuid' })
    contactId!: string;
    @Property({ name: 'promotion_id', type: 'uuid', nullable: true })
    promotionId?: string | null;
    @Property({ type: 'text' })
    code!: string;
    @Property({ name: 'expires_at', type: Date, nullable: true })
    expiresAt?: Date | null;
    @Property({ name: 'redeemed_at', type: Date, nullable: true })
    redeemedAt?: Date | null;
    @Property({ name: 'order_id', type: 'uuid', nullable: true })
    orderId?: string | null;
    @Property({ name: 'discount_amount', type: 'numeric', nullable: true })
    discountAmount?: string | null;
    @Property({ name: 'currency_code', type: 'text', nullable: true })
    currencyCode?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_portal_messages' })
@Index({ name: 'marketing_portal_messages_customer_idx', properties: ['tenantId', 'organizationId', 'customerId', 'placement'] })
export class MarketingPortalMessage {
    [OptionalProps]?: 'createdAt' | 'impressions' | 'clickedAt' | 'dismissedAt' | 'isServiceNotice' | 'format' | 'portalSlot' | 'segmentId' | 'frequencySession' | 'frequencyDay' | 'frequencyWeek' | 'hideAfterCta' | 'startsAt' | 'styleVariant';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'customer_id', type: 'uuid' })
    customerId!: string;
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ name: 'run_id', type: 'uuid', nullable: true })
    runId?: string | null;
    @Property({ type: 'text' })
    placement!: 'home' | 'dashboard' | 'both';
    @Property({ type: 'text' })
    variant!: 'banner' | 'card' | 'info';
    @Property({ name: 'format', type: 'text', nullable: true })
    format?: 'banner' | 'slide_in' | 'modal' | 'classic' | null;
    @Property({ name: 'portal_slot', type: 'text', nullable: true })
    portalSlot?: string | null;
    @Property({ name: 'segment_id', type: 'uuid', nullable: true })
    segmentId?: string | null;
    @Property({ name: 'frequency_session', type: 'int', nullable: true })
    frequencySession?: number | null;
    @Property({ name: 'frequency_day', type: 'int', nullable: true })
    frequencyDay?: number | null;
    @Property({ name: 'frequency_week', type: 'int', nullable: true })
    frequencyWeek?: number | null;
    @Property({ name: 'hide_after_cta', type: 'boolean', nullable: true })
    hideAfterCta?: boolean | null;
    @Property({ name: 'starts_at', type: Date, nullable: true })
    startsAt?: Date | null;
    @Property({ name: 'style_variant', type: 'text', nullable: true })
    styleVariant?: string | null;
    @Property({ type: 'text' })
    title!: string;
    @Property({ type: 'text' })
    body!: string;
    @Property({ name: 'cta_label', type: 'text', nullable: true })
    ctaLabel?: string | null;
    @Property({ name: 'cta_url', type: 'text', nullable: true })
    ctaUrl?: string | null;
    @Property({ name: 'coupon_code', type: 'text', nullable: true })
    couponCode?: string | null;
    @Property({ type: 'int', default: 2 })
    priority!: number;
    @Property({ name: 'is_service_notice', type: 'boolean', default: false })
    isServiceNotice: boolean = false;
    @Property({ name: 'expires_at', type: Date, nullable: true })
    expiresAt?: Date | null;
    @Property({ type: 'int', default: 0 })
    impressions: number = 0;
    @Property({ name: 'clicked_at', type: Date, nullable: true })
    clickedAt?: Date | null;
    @Property({ name: 'dismissed_at', type: Date, nullable: true })
    dismissedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_staff_push_throttles' })
@Unique({ name: 'marketing_staff_push_throttle_uq', properties: ['tenantId', 'organizationId', 'userId', 'contactId'] })
export class MarketingStaffPushThrottle {
    [OptionalProps]?: 'sentAt' | 'count';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'user_id', type: 'uuid' })
    userId!: string;
    @Property({ name: 'contact_id', type: 'uuid' })
    contactId!: string;
    @Property({ type: 'int', default: 1 })
    count: number = 1;
    @Property({ name: 'sent_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    sentAt!: Date;
}
@Entity({ tableName: 'marketing_holdout_groups' })
@Index({ name: 'marketing_holdout_groups_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
export class MarketingHoldoutGroup {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'salesChannelId' | 'campaignId' | 'startsAt' | 'endsAt' | 'autoEnd';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'text' })
    scope!: 'global' | 'campaign';
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ type: 'text' })
    name!: string;
    @Property({ name: 'holdout_percent', type: 'int' })
    holdoutPercent!: number;
    @Property({ type: 'text', default: 'draft' })
    status: 'draft' | 'active' | 'ended' = 'draft';
    @Property({ name: 'starts_at', type: Date, nullable: true })
    startsAt?: Date | null;
    @Property({ name: 'ends_at', type: Date, nullable: true })
    endsAt?: Date | null;
    @Property({ name: 'auto_end', type: 'boolean', default: true })
    autoEnd: boolean = true;
    @Property({ name: 'created_by', type: 'uuid', nullable: true })
    createdBy?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_holdout_assignments' })
@Unique({ name: 'marketing_holdout_assignments_uq', properties: ['tenantId', 'organizationId', 'holdoutGroupId', 'subjectId'] })
@Index({ name: 'marketing_holdout_assignments_subject_idx', properties: ['tenantId', 'organizationId', 'subjectId'] })
export class MarketingHoldoutAssignment {
    [OptionalProps]?: 'assignedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'holdout_group_id', type: 'uuid' })
    holdoutGroupId!: string;
    @Property({ name: 'subject_id', type: 'uuid' })
    subjectId!: string;
    @Property({ type: 'text' })
    bucket!: 'treated' | 'holdout';
    @Property({ name: 'assigned_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    assignedAt!: Date;
}
@Entity({ tableName: 'marketing_campaign_approvals' })
@Index({ name: 'marketing_campaign_approvals_queue_idx', properties: ['tenantId', 'organizationId', 'status'] })
@Index({ name: 'marketing_campaign_approvals_resource_idx', properties: ['tenantId', 'organizationId', 'resourceType', 'resourceId'] })
export class MarketingCampaignApproval {
    [OptionalProps]?: 'submittedAt' | 'reviewedBy' | 'reviewedAt' | 'workflowTaskId' | 'guardrailsSnapshotJson';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'resource_type', type: 'text' })
    resourceType!: 'campaign' | 'form';
    @Property({ name: 'resource_id', type: 'uuid' })
    resourceId!: string;
    @Property({ name: 'revision_id', type: 'text' })
    revisionId!: string;
    @Property({ type: 'text', default: 'draft' })
    status: 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'published' = 'draft';
    @Property({ name: 'submitted_by', type: 'uuid', nullable: true })
    submittedBy?: string | null;
    @Property({ name: 'submitted_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    submittedAt!: Date;
    @Property({ name: 'reviewed_by', type: 'uuid', nullable: true })
    reviewedBy?: string | null;
    @Property({ name: 'reviewed_at', type: Date, nullable: true })
    reviewedAt?: Date | null;
    @Property({ name: 'guardrails_snapshot_json', type: 'jsonb' })
    guardrailsSnapshotJson: Record<string, unknown> = {};
    @Property({ name: 'workflow_task_id', type: 'uuid', nullable: true })
    workflowTaskId?: string | null;
}
@Entity({ tableName: 'marketing_approval_comments' })
@Index({ name: 'marketing_approval_comments_approval_idx', properties: ['approvalId', 'createdAt'] })
export class MarketingApprovalComment {
    [OptionalProps]?: 'createdAt' | 'targetStepId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'approval_id', type: 'uuid' })
    approvalId!: string;
    @Property({ name: 'author_id', type: 'uuid' })
    authorId!: string;
    @Property({ name: 'target_step_id', type: 'text', nullable: true })
    targetStepId?: string | null;
    @Property({ type: 'text' })
    body!: string;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_predictive_daily_snapshots' })
@Unique({ name: 'marketing_predictive_daily_snapshots_uq', properties: ['tenantId', 'organizationId', 'day'] })
export class MarketingPredictiveDailySnapshot {
    [OptionalProps]?: 'computedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    day!: string;
    @Property({ type: 'jsonb' })
    payload!: Record<string, unknown>;
    @Property({ name: 'computed_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    computedAt!: Date;
}
@Entity({ tableName: 'marketing_quiz_configs' })
@Unique({ name: 'marketing_quiz_configs_slug_uq', properties: ['tenantId', 'organizationId', 'slug'] })
@Index({ name: 'marketing_quiz_configs_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
export class MarketingQuizConfig {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'presentation' | 'captureMode' | 'crmEntity' | 'overwritePolicy' | 'templateKey' | 'fieldMappings' | 'recommendationRules' | 'displayConfig' | 'couponConfig' | 'salesChannelId' | 'formId' | 'journeyId' | 'origin' | 'reviewedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'form_id', type: 'uuid', nullable: true })
    formId?: string | null;
    @Property({ type: 'text' })
    slug!: string;
    @Property({ type: 'text' })
    title!: string;
    @Property({ name: 'template_key', type: 'text', default: 'blank' })
    templateKey: string = 'blank';
    @Property({ type: 'text', default: 'inline' })
    presentation: 'inline' | 'lp' | 'popup' | 'slide_in' = 'inline';
    @Property({ type: 'text', default: 'draft' })
    status: 'draft' | 'in_review' | 'published' | 'archived' = 'draft';
    @Property({ name: 'capture_mode', type: 'text', default: 'required' })
    captureMode: 'required' | 'optional' = 'required';
    @Property({ name: 'crm_entity', type: 'text', default: 'customers:person' })
    crmEntity: 'customers:person' | 'customers:company' = 'customers:person';
    @Property({ name: 'overwrite_policy', type: 'text', default: 'fill_empty' })
    overwritePolicy: 'fill_empty' | 'always' = 'fill_empty';
    @Property({ name: 'field_mappings', type: 'jsonb' })
    fieldMappings: Array<Record<string, unknown>> = [];
    @Property({ name: 'recommendation_rules', type: 'jsonb' })
    recommendationRules: Array<Record<string, unknown>> = [];
    @Property({ name: 'display_config', type: 'jsonb' })
    displayConfig: Record<string, unknown> = {};
    @Property({ name: 'coupon_config', type: 'jsonb' })
    couponConfig: Record<string, unknown> = {};
    @Property({ name: 'journey_id', type: 'uuid', nullable: true })
    journeyId?: string | null;
    @Property({ type: 'text', nullable: true })
    origin?: 'ai' | 'mcp' | null;
    @Property({ name: 'reviewed_at', type: Date, nullable: true })
    reviewedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_quiz_sessions' })
@Index({ name: 'marketing_quiz_sessions_quiz_idx', properties: ['tenantId', 'organizationId', 'quizId', 'createdAt'] })
@Index({ name: 'marketing_quiz_sessions_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
export class MarketingQuizSession {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'anonymous' | 'consentRecorded' | 'answers' | 'result' | 'subjectEntityId' | 'email' | 'normalizedEmailHash' | 'completedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'quiz_id', type: 'uuid' })
    quizId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ type: 'text', nullable: true })
    email?: string | null;
    @Property({ name: 'normalized_email_hash', type: 'text', nullable: true })
    normalizedEmailHash?: string | null;
    @Property({ type: 'jsonb' })
    answers: Record<string, unknown> = {};
    @Property({ type: 'jsonb' })
    result: Record<string, unknown> = {};
    @Property({ type: 'boolean', default: true })
    anonymous: boolean = true;
    @Property({ name: 'consent_recorded', type: 'boolean', default: false })
    consentRecorded: boolean = false;
    @Property({ name: 'completed_at', type: Date, nullable: true })
    completedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_loyalty_configs' })
export class MarketingLoyaltyConfig {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'currencyNames' | 'earnRules' | 'gracePeriodDays' | 'protectManualTiers' | 'qualification' | 'qualificationWindowMonths' | 'referralConfig' | 'salesChannelId' | 'expiryMonths' | 'remindDaysBeforeExpiry';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'text', default: 'draft' })
    status: 'draft' | 'active' | 'paused' = 'draft';
    @Property({ name: 'currency_names', type: 'jsonb' })
    currencyNames: Record<string, string> = {};
    @Property({ name: 'earn_rules', type: 'jsonb' })
    earnRules: Array<Record<string, unknown>> = [];
    @Property({ name: 'expiry_months', type: 'int', nullable: true })
    expiryMonths?: number | null;
    @Property({ name: 'remind_days_before_expiry', type: 'int', nullable: true })
    remindDaysBeforeExpiry?: number | null;
    @Property({ name: 'grace_period_days', type: 'int', default: 30 })
    gracePeriodDays: number = 30;
    @Property({ name: 'protect_manual_tiers', type: 'boolean', default: true })
    protectManualTiers: boolean = true;
    @Property({ type: 'text', default: 'spend' })
    qualification: 'spend' | 'points' = 'spend';
    @Property({ name: 'qualification_window_months', type: 'int', default: 12 })
    qualificationWindowMonths: number = 12;
    @Property({ name: 'referral_config', type: 'jsonb' })
    referralConfig: Record<string, unknown> = {};
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_loyalty_tiers' })
@Unique({ name: 'marketing_loyalty_tiers_key_uq', properties: ['tenantId', 'organizationId', 'configId', 'key'] })
export class MarketingLoyaltyTier {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'threshold' | 'pointsMultiplier' | 'sortOrder' | 'customerGroupId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'config_id', type: 'uuid' })
    configId!: string;
    @Property({ type: 'text' })
    key!: string;
    @Property({ type: 'text' })
    name!: string;
    @Property({ type: 'decimal', default: 0 })
    threshold: string = '0';
    @Property({ name: 'points_multiplier', type: 'decimal', default: 1 })
    pointsMultiplier: string = '1';
    @Property({ name: 'customer_group_id', type: 'uuid', nullable: true })
    customerGroupId?: string | null;
    @Property({ name: 'sort_order', type: 'int', default: 0 })
    sortOrder: number = 0;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_loyalty_rewards' })
@Index({ name: 'marketing_loyalty_rewards_config_idx', properties: ['tenantId', 'organizationId', 'configId', 'status'] })
export class MarketingLoyaltyReward {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'validityDays' | 'status' | 'promotionId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'config_id', type: 'uuid' })
    configId!: string;
    @Property({ type: 'text' })
    name!: string;
    @Property({ name: 'points_cost', type: 'int' })
    pointsCost!: number;
    @Property({ name: 'promotion_id', type: 'uuid', nullable: true })
    promotionId?: string | null;
    @Property({ name: 'validity_days', type: 'int', default: 30 })
    validityDays: number = 30;
    @Property({ type: 'text', default: 'active' })
    status: 'active' | 'paused' = 'active';
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_loyalty_accounts' })
@Unique({ name: 'marketing_loyalty_accounts_subject_uq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
export class MarketingLoyaltyAccount {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'availablePoints' | 'pendingPoints' | 'lifetimePoints' | 'tierKey' | 'tierLockedManual' | 'tierAtRiskUntil' | 'qualifyingSpend';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ name: 'available_points', type: 'int', default: 0 })
    availablePoints: number = 0;
    @Property({ name: 'pending_points', type: 'int', default: 0 })
    pendingPoints: number = 0;
    @Property({ name: 'lifetime_points', type: 'int', default: 0 })
    lifetimePoints: number = 0;
    @Property({ name: 'tier_key', type: 'text', default: 'bronze' })
    tierKey: string = 'bronze';
    @Property({ name: 'tier_locked_manual', type: 'boolean', default: false })
    tierLockedManual: boolean = false;
    @Property({ name: 'tier_at_risk_until', type: Date, nullable: true })
    tierAtRiskUntil?: Date | null;
    @Property({ name: 'qualifying_spend', type: 'decimal', default: 0 })
    qualifyingSpend: string = '0';
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_loyalty_ledger' })
@Index({ name: 'marketing_loyalty_ledger_account_idx', properties: ['tenantId', 'organizationId', 'accountId', 'createdAt'] })
export class MarketingLoyaltyLedger {
    [OptionalProps]?: 'createdAt' | 'status' | 'reason' | 'orderId' | 'actorUserId' | 'availableAt' | 'expiresAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'account_id', type: 'uuid' })
    accountId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ type: 'int' })
    delta!: number;
    @Property({ name: 'balance_after', type: 'int' })
    balanceAfter!: number;
    @Property({ type: 'text' })
    kind!: string;
    @Property({ type: 'text', default: 'available' })
    status: 'pending' | 'available' | 'expired' = 'available';
    @Property({ type: 'text', nullable: true })
    reason?: string | null;
    @Property({ name: 'order_id', type: 'uuid', nullable: true })
    orderId?: string | null;
    @Property({ name: 'actor_user_id', type: 'uuid', nullable: true })
    actorUserId?: string | null;
    @Property({ name: 'available_at', type: Date, nullable: true })
    availableAt?: Date | null;
    @Property({ name: 'expires_at', type: Date, nullable: true })
    expiresAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_loyalty_redemptions' })
@Index({ name: 'marketing_loyalty_redemptions_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'createdAt'] })
export class MarketingLoyaltyRedemption {
    [OptionalProps]?: 'createdAt' | 'status' | 'couponCode' | 'expiresAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'account_id', type: 'uuid' })
    accountId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ name: 'reward_id', type: 'uuid' })
    rewardId!: string;
    @Property({ name: 'points_spent', type: 'int' })
    pointsSpent!: number;
    @Property({ name: 'coupon_code', type: 'text', nullable: true })
    couponCode?: string | null;
    @Property({ type: 'text', default: 'issued' })
    status: 'issued' | 'used' | 'expired' | 'review' = 'issued';
    @Property({ name: 'expires_at', type: Date, nullable: true })
    expiresAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_growth_recommendations' })
@Index({ name: 'marketing_growth_recommendations_inbox_idx', properties: ['tenantId', 'organizationId', 'status', 'detectedAt'] })
export class MarketingGrowthRecommendation {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'priority' | 'evidence' | 'estimatedImpact' | 'status' | 'snoozedUntil' | 'plan' | 'draftIds' | 'detectedAt' | 'salesChannelId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'text' })
    kind!: 'revenue' | 'deliverability' | 'rfm_at_risk' | 'wms_overstock';
    @Property({ type: 'text', default: 'high' })
    priority: 'critical' | 'high' | 'opportunity' = 'high';
    @Property({ type: 'text' })
    title!: string;
    @Property({ type: 'jsonb' })
    evidence: Record<string, unknown> = {};
    @Property({ name: 'estimated_impact', type: 'decimal', nullable: true })
    estimatedImpact?: string | null;
    @Property({ type: 'text', default: 'open' })
    status: 'open' | 'snoozed' | 'dismissed' | 'drafted' = 'open';
    @Property({ name: 'snoozed_until', type: Date, nullable: true })
    snoozedUntil?: Date | null;
    @Property({ type: 'jsonb' })
    plan: Record<string, unknown> = {};
    @Property({ name: 'draft_ids', type: 'jsonb' })
    draftIds: string[] = [];
    @Property({ name: 'detected_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    detectedAt!: Date;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_fatigue_policies' })
export class MarketingFatiguePolicy {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'enabled' | 'scope' | 'max24h' | 'max7d' | 'max30d' | 'channelCaps' | 'allowHighPriorityOverflow' | 'onLimit' | 'maxDeferHours' | 'respectQuietHours' | 'salesChannelId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'boolean', default: false })
    enabled: boolean = false;
    @Property({ type: 'text', default: 'tenant' })
    scope: 'tenant' | 'sales_channel' = 'tenant';
    @Property({ name: 'max_24h', type: 'int', default: 2 })
    max24h: number = 2;
    @Property({ name: 'max_7d', type: 'int', default: 5 })
    max7d: number = 5;
    @Property({ name: 'max_30d', type: 'int', nullable: true })
    max30d?: number | null;
    @Property({ name: 'channel_caps', type: 'jsonb' })
    channelCaps: Record<string, number> = {};
    @Property({ name: 'allow_high_priority_overflow', type: 'boolean', default: false })
    allowHighPriorityOverflow: boolean = false;
    @Property({ name: 'on_limit', type: 'text', default: 'defer_until_slot' })
    onLimit: 'defer_until_slot' | 'skip' = 'defer_until_slot';
    @Property({ name: 'max_defer_hours', type: 'int', default: 48 })
    maxDeferHours: number = 48;
    @Property({ name: 'respect_quiet_hours', type: 'boolean', default: true })
    respectQuietHours: boolean = true;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_fatigue_decisions' })
@Index({ name: 'marketing_fatigue_decisions_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'createdAt'] })
export class MarketingFatigueDecision {
    [OptionalProps]?: 'createdAt' | 'campaignId' | 'runId' | 'deferredUntil';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ name: 'run_id', type: 'uuid', nullable: true })
    runId?: string | null;
    @Property({ type: 'text' })
    channel!: string;
    @Property({ type: 'text' })
    priority!: string;
    @Property({ type: 'text' })
    action!: 'allow' | 'defer' | 'skip';
    @Property({ type: 'text' })
    reason!: string;
    @Property({ name: 'deferred_until', type: Date, nullable: true })
    deferredUntil?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_invoice_guard_policies' })
@Index({ name: 'marketing_invoice_guard_policies_scope_idx', properties: ['tenantId', 'organizationId'] })
export class MarketingInvoiceGuardPolicy {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'enabled' | 'graceDays' | 'minAmount' | 'entityScope' | 'action' | 'allowQuoteFollowup' | 'salesChannelId' | 'lastSweptAt' | 'lastSweepCustomers' | 'skippedUnlinkedInvoices' | 'lastSweepError';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'boolean', default: false })
    enabled: boolean = false;
    @Property({ name: 'grace_days', type: 'int', default: 7 })
    graceDays: number = 7;
    @Property({ name: 'min_amount', type: 'numeric', default: '100' })
    minAmount: string = '100';
    @Property({ name: 'entity_scope', type: 'text', default: 'company_and_contacts' })
    entityScope: 'company_and_contacts' | 'person_only' = 'company_and_contacts';
    @Property({ type: 'text', default: 'pause_until_paid' })
    action: 'pause_until_paid' | 'skip_step' | 'exit_journey' = 'pause_until_paid';
    @Property({ name: 'allow_quote_followup', type: 'boolean', default: false })
    allowQuoteFollowup: boolean = false;
    @Property({ name: 'last_swept_at', type: Date, nullable: true })
    lastSweptAt?: Date | null;
    @Property({ name: 'last_sweep_customers', type: 'int', default: 0 })
    lastSweepCustomers: number = 0;
    @Property({ name: 'skipped_unlinked_invoices', type: 'int', default: 0 })
    skippedUnlinkedInvoices: number = 0;
    @Property({ name: 'last_sweep_error', type: 'text', nullable: true })
    lastSweepError?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_invoice_guard_states' })
@Unique({ name: 'marketing_invoice_guard_states_subject_uq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
@Index({ name: 'marketing_invoice_guard_states_active_idx', properties: ['tenantId', 'organizationId', 'active'] })
export class MarketingInvoiceGuardState {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'active' | 'overdueInvoiceCount' | 'totalOverdueBaseAmount' | 'salesChannelId' | 'companyEntityId' | 'invoiceSummary';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ name: 'company_entity_id', type: 'uuid', nullable: true })
    companyEntityId?: string | null;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'boolean', default: false })
    active: boolean = false;
    @Property({ name: 'overdue_invoice_count', type: 'int', default: 0 })
    overdueInvoiceCount: number = 0;
    @Property({ name: 'total_overdue_base_amount', type: 'numeric', default: '0' })
    totalOverdueBaseAmount: string = '0';
    @Property({ name: 'invoice_summary', type: 'jsonb', nullable: true })
    invoiceSummary?: Array<Record<string, unknown>> | null;
    @Property({ name: 'last_swept_at', type: Date, nullable: true })
    lastSweptAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_bandit_states' })
@Unique({ name: 'marketing_bandit_states_step_uq', properties: ['tenantId', 'organizationId', 'campaignId', 'stepId'] })
export class MarketingBanditState {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'goal' | 'explorationFloor' | 'minSampleSize' | 'minConversions' | 'lockedWinner' | 'coldStart' | 'weights' | 'stats' | 'lastRecalculatedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'step_id', type: 'text' })
    stepId!: string;
    @Property({ type: 'text', default: 'net_revenue' })
    goal: 'net_revenue' | 'conversion' | 'clicks' = 'net_revenue';
    @Property({ name: 'exploration_floor', type: 'numeric', default: '0.10' })
    explorationFloor: string = '0.10';
    @Property({ name: 'min_sample_size', type: 'int', default: 100 })
    minSampleSize: number = 100;
    @Property({ name: 'min_conversions', type: 'int', default: 15 })
    minConversions: number = 15;
    @Property({ name: 'locked_winner', type: 'text', nullable: true })
    lockedWinner?: string | null;
    @Property({ name: 'cold_start', type: 'boolean', default: true })
    coldStart: boolean = true;
    @Property({ type: 'jsonb' })
    weights: Record<string, number> = {};
    @Property({ type: 'jsonb' })
    stats: Record<string, unknown> = {};
    @Property({ name: 'last_recalculated_at', type: Date, nullable: true })
    lastRecalculatedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_bandit_weight_logs' })
@Index({ name: 'marketing_bandit_weight_logs_step_idx', properties: ['tenantId', 'organizationId', 'campaignId', 'stepId', 'createdAt'] })
export class MarketingBanditWeightLog {
    [OptionalProps]?: 'createdAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'step_id', type: 'text' })
    stepId!: string;
    @Property({ name: 'previous_weights', type: 'jsonb' })
    previousWeights: Record<string, number> = {};
    @Property({ name: 'next_weights', type: 'jsonb' })
    nextWeights: Record<string, number> = {};
    @Property({ type: 'jsonb' })
    stats: Record<string, unknown> = {};
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_domain_warmup_plans' })
@Index({ name: 'marketing_domain_warmup_plans_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
export class MarketingDomainWarmupPlan {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'dayIndex' | 'startPerDay' | 'targetPerDay' | 'profile' | 'customRate' | 'bounceBrake' | 'spamBrake' | 'prioritizeEngaged' | 'brakeReason' | 'pausedAt' | 'salesChannelId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'communication_channel_id', type: 'uuid' })
    communicationChannelId!: string;
    @Property({ name: 'channel_label', type: 'text' })
    channelLabel!: string;
    @Property({ type: 'text', default: 'draft' })
    status: 'draft' | 'active' | 'paused' | 'completed' = 'draft';
    @Property({ name: 'day_index', type: 'int', default: 0 })
    dayIndex: number = 0;
    @Property({ name: 'start_per_day', type: 'int', default: 200 })
    startPerDay: number = 200;
    @Property({ name: 'target_per_day', type: 'int', default: 20000 })
    targetPerDay: number = 20000;
    @Property({ type: 'text', default: 'standard' })
    profile: 'conservative' | 'standard' | 'custom' = 'standard';
    @Property({ name: 'custom_rate', type: 'numeric', nullable: true })
    customRate?: string | null;
    @Property({ name: 'bounce_brake', type: 'numeric', default: '0.02' })
    bounceBrake: string = '0.02';
    @Property({ name: 'spam_brake', type: 'numeric', default: '0.001' })
    spamBrake: string = '0.001';
    @Property({ name: 'prioritize_engaged', type: 'boolean', default: true })
    prioritizeEngaged: boolean = true;
    @Property({ name: 'brake_reason', type: 'text', nullable: true })
    brakeReason?: string | null;
    @Property({ name: 'paused_at', type: Date, nullable: true })
    pausedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_domain_warmup_daily_logs' })
@Unique({ name: 'marketing_domain_warmup_daily_logs_day_uq', properties: ['planId', 'day'] })
export class MarketingDomainWarmupDailyLog {
    [OptionalProps]?: 'createdAt' | 'sent' | 'hardBounces' | 'complaints' | 'queued';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'plan_id', type: 'uuid' })
    planId!: string;
    @Property({ type: 'date' })
    day!: string;
    @Property({ name: 'daily_limit', type: 'int' })
    dailyLimit!: number;
    @Property({ type: 'int', default: 0 })
    sent: number = 0;
    @Property({ name: 'hard_bounces', type: 'int', default: 0 })
    hardBounces: number = 0;
    @Property({ type: 'int', default: 0 })
    complaints: number = 0;
    @Property({ type: 'int', default: 0 })
    queued: number = 0;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_sunset_policies' })
@Index({ name: 'marketing_sunset_policies_scope_idx', properties: ['tenantId', 'organizationId'] })
export class MarketingSunsetPolicy {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'enabled' | 'inactiveDays' | 'minCampaigns' | 'ignoreAppleMpp' | 'excludeRecentBuyersDays' | 'excludeVip' | 'excludeOpenDeal' | 'winbackDays' | 'afterWinback' | 'winbackCampaignId' | 'salesChannelId' | 'lastPreviewCount';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'boolean', default: false })
    enabled: boolean = false;
    @Property({ name: 'inactive_days', type: 'int', default: 120 })
    inactiveDays: number = 120;
    @Property({ name: 'min_campaigns', type: 'int', default: 6 })
    minCampaigns: number = 6;
    @Property({ name: 'ignore_apple_mpp', type: 'boolean', default: true })
    ignoreAppleMpp: boolean = true;
    @Property({ name: 'exclude_recent_buyers_days', type: 'int', default: 180 })
    excludeRecentBuyersDays: number = 180;
    @Property({ name: 'exclude_vip', type: 'boolean', default: true })
    excludeVip: boolean = true;
    @Property({ name: 'exclude_open_deal', type: 'boolean', default: true })
    excludeOpenDeal: boolean = true;
    @Property({ name: 'winback_campaign_id', type: 'uuid', nullable: true })
    winbackCampaignId?: string | null;
    @Property({ name: 'winback_days', type: 'int', default: 14 })
    winbackDays: number = 14;
    @Property({ name: 'after_winback', type: 'text', default: 'suppress' })
    afterWinback: 'suppress' | 'keep' = 'suppress';
    @Property({ name: 'last_preview_count', type: 'int', default: 0 })
    lastPreviewCount: number = 0;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_sunset_states' })
@Unique({ name: 'marketing_sunset_states_subject_uq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
export class MarketingSunsetState {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'winbackStartedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid' })
    subjectEntityId!: string;
    @Property({ type: 'text', default: 'watching' })
    status: 'watching' | 'winback' | 'suppressed' = 'watching';
    @Property({ name: 'winback_started_at', type: Date, nullable: true })
    winbackStartedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_gdpr_audit_exports' })
@Index({ name: 'marketing_gdpr_audit_exports_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
export class MarketingGdprAuditExport {
    [OptionalProps]?: 'createdAt' | 'subjectEntityId' | 'periodFrom' | 'periodTo' | 'generatedBy' | 'payload';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'scope_kind', type: 'text' })
    scopeKind: 'subject' | 'tenant' = 'subject';
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ name: 'period_from', type: Date, nullable: true })
    periodFrom?: Date | null;
    @Property({ name: 'period_to', type: Date, nullable: true })
    periodTo?: Date | null;
    @Property({ type: 'text' })
    format: 'zip' | 'pdf' = 'zip';
    @Property({ name: 'file_sha256', type: 'text' })
    fileSha256!: string;
    @Property({ type: 'jsonb' })
    payload: Record<string, unknown> = {};
    @Property({ name: 'generated_by', type: 'uuid', nullable: true })
    generatedBy?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_ad_sync_connections' })
@Unique({ name: 'marketing_ad_sync_connections_platform_uq', properties: ['tenantId', 'organizationId', 'platform'] })
export class MarketingAdSyncConnection {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'accountLabel' | 'accountExternalId' | 'tokenExpiresAt' | 'lastError' | 'webhookUrl' | 'webhookSecret';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    platform!: 'meta' | 'google' | 'linkedin' | 'webhook';
    @Property({ type: 'text', default: 'disconnected' })
    status: 'disconnected' | 'connected' | 'expired' | 'error' = 'disconnected';
    @Property({ name: 'account_label', type: 'text', nullable: true })
    accountLabel?: string | null;
    @Property({ name: 'account_external_id', type: 'text', nullable: true })
    accountExternalId?: string | null;
    @Property({ name: 'token_expires_at', type: Date, nullable: true })
    tokenExpiresAt?: Date | null;
    @Property({ name: 'last_error', type: 'text', nullable: true })
    lastError?: string | null;
    @Property({ name: 'webhook_url', type: 'text', nullable: true })
    webhookUrl?: string | null;
    @Property({ name: 'webhook_secret', type: 'text', nullable: true })
    webhookSecret?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_ad_sync_rules' })
@Index({ name: 'marketing_ad_sync_rules_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
export class MarketingAdSyncRule {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'excludeRecentBuyers' | 'excludeRecentBuyerDays' | 'excludeHoldout' | 'excludeDebtors' | 'frequency' | 'salesChannelId' | 'audienceLabel' | 'lastRunAt' | 'lastMatchRate' | 'segmentId' | 'staticListId' | 'holdoutGroupId' | 'audienceExternalId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'segment_id', type: 'uuid', nullable: true })
    segmentId?: string | null;
    @Property({ name: 'static_list_id', type: 'uuid', nullable: true })
    staticListId?: string | null;
    @Property({ name: 'holdout_group_id', type: 'uuid', nullable: true })
    holdoutGroupId?: string | null;
    @Property({ type: 'text' })
    platform!: 'meta' | 'google' | 'linkedin' | 'webhook';
    @Property({ type: 'text' })
    mode!: 'include' | 'suppress';
    @Property({ name: 'audience_external_id', type: 'text', nullable: true })
    audienceExternalId?: string | null;
    @Property({ name: 'audience_label', type: 'text', nullable: true })
    audienceLabel?: string | null;
    @Property({ type: 'text', default: 'draft' })
    status: 'draft' | 'active' | 'paused' = 'draft';
    @Property({ name: 'exclude_recent_buyers', type: 'boolean', default: true })
    excludeRecentBuyers: boolean = true;
    @Property({ name: 'exclude_recent_buyer_days', type: 'int', default: 14 })
    excludeRecentBuyerDays: number = 14;
    @Property({ name: 'exclude_holdout', type: 'boolean', default: true })
    excludeHoldout: boolean = true;
    @Property({ name: 'exclude_debtors', type: 'boolean', default: false })
    excludeDebtors: boolean = false;
    @Property({ type: 'text', default: '6h' })
    frequency: '6h' | 'daily' | 'manual' = '6h';
    @Property({ name: 'last_run_at', type: Date, nullable: true })
    lastRunAt?: Date | null;
    @Property({ name: 'last_match_rate', type: 'numeric', nullable: true })
    lastMatchRate?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_ad_sync_memberships' })
@Unique({ name: 'marketing_ad_sync_memberships_hash_uq', properties: ['ruleId', 'identifierHash'] })
@Index({ name: 'marketing_ad_sync_memberships_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
export class MarketingAdSyncMembership {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'subjectEntityId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'rule_id', type: 'uuid' })
    ruleId!: string;
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ name: 'identifier_hash', type: 'text' })
    identifierHash!: string;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_ad_sync_runs' })
@Index({ name: 'marketing_ad_sync_runs_rule_idx', properties: ['tenantId', 'organizationId', 'ruleId', 'createdAt'] })
export class MarketingAdSyncRun {
    [OptionalProps]?: 'createdAt' | 'addedCount' | 'removedCount' | 'filteredCount' | 'matchRate' | 'error' | 'status';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'rule_id', type: 'uuid' })
    ruleId!: string;
    @Property({ type: 'text', default: 'ok' })
    status: 'ok' | 'error' | 'retry' = 'ok';
    @Property({ name: 'added_count', type: 'int', default: 0 })
    addedCount: number = 0;
    @Property({ name: 'removed_count', type: 'int', default: 0 })
    removedCount: number = 0;
    @Property({ name: 'filtered_count', type: 'int', default: 0 })
    filteredCount: number = 0;
    @Property({ name: 'match_rate', type: 'numeric', nullable: true })
    matchRate?: string | null;
    @Property({ type: 'text', nullable: true })
    error?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_channel_provider_configs' })
@Index({ name: 'marketing_channel_provider_configs_scope_idx', properties: ['tenantId', 'organizationId', 'channelType'] })
export class MarketingChannelProviderConfig {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'isDefault' | 'salesChannelId' | 'senderConfigJson' | 'dnsLastCheckedAt' | 'dnsStatusJson' | 'credentialRefId' | 'apiKey' | 'webhookSecret' | 'smtpPassword' | 'keyMask' | 'lastError' | 'lastHealthAt' | 'adapterSource';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'channel_type', type: 'text' })
    channelType!: 'email' | 'sms';
    @Property({ name: 'provider_key', type: 'text' })
    providerKey!: string;
    @Property({ type: 'text', default: 'disconnected' })
    status: 'disconnected' | 'connected' | 'error' = 'disconnected';
    @Property({ name: 'is_default', type: 'boolean', default: false })
    isDefault: boolean = false;
    @Property({ name: 'sender_config_json', type: 'jsonb', nullable: true })
    senderConfigJson?: Record<string, unknown> | null;
    @Property({ name: 'dns_last_checked_at', type: Date, nullable: true })
    dnsLastCheckedAt?: Date | null;
    @Property({ name: 'dns_status_json', type: 'jsonb', nullable: true })
    dnsStatusJson?: Record<string, unknown> | null;
    @Property({ name: 'credential_ref_id', type: 'text', nullable: true })
    credentialRefId?: string | null;
    @Property({ name: 'api_key', type: 'text', nullable: true })
    apiKey?: string | null;
    @Property({ name: 'webhook_secret', type: 'text', nullable: true })
    webhookSecret?: string | null;
    @Property({ name: 'smtp_password', type: 'text', nullable: true })
    smtpPassword?: string | null;
    @Property({ name: 'key_mask', type: 'text', nullable: true })
    keyMask?: string | null;
    @Property({ name: 'last_error', type: 'text', nullable: true })
    lastError?: string | null;
    @Property({ name: 'last_health_at', type: Date, nullable: true })
    lastHealthAt?: Date | null;
    @Property({ name: 'adapter_source', type: 'text', nullable: true })
    adapterSource?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_ecosystem_connector_configs' })
@Index({ name: 'marketing_ecosystem_connector_configs_scope_idx', properties: ['tenantId', 'organizationId', 'connectorType'] })
export class MarketingEcosystemConnectorConfig {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'salesChannelId' | 'credentialRefId' | 'channelMetaJson' | 'inboundTokenHash' | 'webhookUrl' | 'botToken' | 'hmacSecret' | 'inboundToken' | 'secretMask' | 'lastError' | 'paused';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'connector_type', type: 'text' })
    connectorType!: 'slack' | 'teams' | 'n8n' | 'make' | 'zapier';
    @Property({ type: 'text', default: 'disconnected' })
    status: 'disconnected' | 'connected' | 'paused' | 'error' = 'disconnected';
    @Property({ type: 'boolean', default: false })
    paused: boolean = false;
    @Property({ name: 'credential_ref_id', type: 'text', nullable: true })
    credentialRefId?: string | null;
    @Property({ name: 'channel_meta_json', type: 'jsonb', nullable: true })
    channelMetaJson?: Record<string, unknown> | null;
    @Property({ name: 'inbound_token_hash', type: 'text', nullable: true })
    inboundTokenHash?: string | null;
    @Property({ name: 'webhook_url', type: 'text', nullable: true })
    webhookUrl?: string | null;
    @Property({ name: 'bot_token', type: 'text', nullable: true })
    botToken?: string | null;
    @Property({ name: 'hmac_secret', type: 'text', nullable: true })
    hmacSecret?: string | null;
    @Property({ name: 'inbound_token', type: 'text', nullable: true })
    inboundToken?: string | null;
    @Property({ name: 'secret_mask', type: 'text', nullable: true })
    secretMask?: string | null;
    @Property({ name: 'last_error', type: 'text', nullable: true })
    lastError?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_analytics_utm_configs' })
@Index({ name: 'marketing_analytics_utm_configs_scope_idx', properties: ['tenantId', 'organizationId'] })
export class MarketingAnalyticsUtmConfig {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'salesChannelId' | 'utmEnabled' | 'utmChannelsJson' | 'utmTemplateJson' | 'preserveManualUtm' | 'ga4Enabled' | 'posthogEnabled' | 'eventsJson' | 'credentialRefIdsJson' | 'ga4MeasurementId' | 'ga4ApiSecret' | 'posthogApiKey' | 'posthogRegion' | 'posthogHost' | 'ga4SecretMask' | 'posthogKeyMask' | 'ga4Sent24h' | 'posthogSent24h' | 'ga4Errors24h' | 'posthogErrors24h';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'utm_enabled', type: 'boolean', default: false })
    utmEnabled: boolean = false;
    @Property({ name: 'utm_channels_json', type: 'jsonb', nullable: true })
    utmChannelsJson?: Record<string, unknown> | null;
    @Property({ name: 'utm_template_json', type: 'jsonb', nullable: true })
    utmTemplateJson?: Record<string, unknown> | null;
    @Property({ name: 'preserve_manual_utm', type: 'boolean', default: true })
    preserveManualUtm: boolean = true;
    @Property({ name: 'ga4_enabled', type: 'boolean', default: false })
    ga4Enabled: boolean = false;
    @Property({ name: 'posthog_enabled', type: 'boolean', default: false })
    posthogEnabled: boolean = false;
    @Property({ name: 'events_json', type: 'jsonb', nullable: true })
    eventsJson?: Record<string, unknown> | null;
    @Property({ name: 'credential_ref_ids_json', type: 'jsonb', nullable: true })
    credentialRefIdsJson?: Record<string, unknown> | null;
    @Property({ name: 'ga4_measurement_id', type: 'text', nullable: true })
    ga4MeasurementId?: string | null;
    @Property({ name: 'ga4_api_secret', type: 'text', nullable: true })
    ga4ApiSecret?: string | null;
    @Property({ name: 'posthog_api_key', type: 'text', nullable: true })
    posthogApiKey?: string | null;
    @Property({ name: 'posthog_region', type: 'text', default: 'eu' })
    posthogRegion: 'eu' | 'us' | 'self' = 'eu';
    @Property({ name: 'posthog_host', type: 'text', nullable: true })
    posthogHost?: string | null;
    @Property({ name: 'ga4_secret_mask', type: 'text', nullable: true })
    ga4SecretMask?: string | null;
    @Property({ name: 'posthog_key_mask', type: 'text', nullable: true })
    posthogKeyMask?: string | null;
    @Property({ name: 'ga4_sent_24h', type: 'int', default: 0 })
    ga4Sent24h: number = 0;
    @Property({ name: 'posthog_sent_24h', type: 'int', default: 0 })
    posthogSent24h: number = 0;
    @Property({ name: 'ga4_errors_24h', type: 'int', default: 0 })
    ga4Errors24h: number = 0;
    @Property({ name: 'posthog_errors_24h', type: 'int', default: 0 })
    posthogErrors24h: number = 0;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_ecosystem_deliveries' })
@Index({ name: 'marketing_ecosystem_deliveries_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
export class MarketingEcosystemDelivery {
    [OptionalProps]?: 'createdAt' | 'httpStatus' | 'durationMs' | 'attempts' | 'responseBody' | 'error' | 'signaturePreview' | 'eventLabel' | 'targetHost';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'connector_id', type: 'uuid' })
    connectorId!: string;
    @Property({ name: 'event_key', type: 'text' })
    eventKey!: string;
    @Property({ name: 'event_label', type: 'text', nullable: true })
    eventLabel?: string | null;
    @Property({ name: 'target_host', type: 'text', nullable: true })
    targetHost?: string | null;
    @Property({ name: 'http_status', type: 'int', nullable: true })
    httpStatus?: number | null;
    @Property({ name: 'duration_ms', type: 'int', nullable: true })
    durationMs?: number | null;
    @Property({ type: 'int', default: 1 })
    attempts: number = 1;
    @Property({ name: 'signature_preview', type: 'text', nullable: true })
    signaturePreview?: string | null;
    @Property({ name: 'response_body', type: 'text', nullable: true })
    responseBody?: string | null;
    @Property({ type: 'text', nullable: true })
    error?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_sdk_extension_overrides' })
@Unique({ name: 'marketing_sdk_extension_overrides_key_uq', properties: ['tenantId', 'organizationId', 'extensionId'] })
export class MarketingSdkExtensionOverride {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'enabled';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'extension_id', type: 'text' })
    extensionId!: string;
    @Property({ type: 'boolean', default: true })
    enabled: boolean = true;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_idempotency_keys' })
@Unique({ name: 'marketing_idempotency_keys_scope_key_uq', properties: ['tenantId', 'organizationId', 'idempotencyKey'] })
@Index({ name: 'marketing_idempotency_keys_expires_idx', properties: ['tenantId', 'organizationId', 'expiresAt'] })
export class MarketingIdempotencyKey {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'blockedCount' | 'campaignId' | 'runId' | 'stepId' | 'subjectEntityId' | 'lastBlockedAt' | 'lastBlockReason';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'idempotency_key', type: 'text' })
    idempotencyKey!: string;
    @Property({ type: 'text' })
    kind!: 'send' | 'event' | 'replay';
    @Property({ name: 'campaign_id', type: 'uuid', nullable: true })
    campaignId?: string | null;
    @Property({ name: 'run_id', type: 'uuid', nullable: true })
    runId?: string | null;
    @Property({ name: 'step_id', type: 'text', nullable: true })
    stepId?: string | null;
    @Property({ name: 'subject_entity_id', type: 'uuid', nullable: true })
    subjectEntityId?: string | null;
    @Property({ name: 'blocked_count', type: 'integer', default: 0 })
    blockedCount: number = 0;
    @Property({ name: 'last_blocked_at', type: Date, nullable: true })
    lastBlockedAt?: Date | null;
    @Property({ name: 'last_block_reason', type: 'text', nullable: true })
    lastBlockReason?: string | null;
    @Property({ name: 'expires_at', type: Date })
    expiresAt!: Date;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_esp_webhook_logs' })
@Index({ name: 'marketing_esp_webhook_logs_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
export class MarketingEspWebhookLog {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'resolvedBrandId' | 'eventType' | 'rawErrorCode' | 'redactedPayload';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    provider!: string;
    @Property({ name: 'hmac_status', type: 'text' })
    hmacStatus!: 'valid' | 'invalid' | 'missing';
    @Property({ name: 'resolved_brand_id', type: 'uuid', nullable: true })
    resolvedBrandId?: string | null;
    @Property({ name: 'event_type', type: 'text', nullable: true })
    eventType?: string | null;
    @Property({ name: 'http_status', type: 'integer' })
    httpStatus!: number;
    @Property({ name: 'raw_error_code', type: 'text', nullable: true })
    rawErrorCode?: string | null;
    @Property({ name: 'redacted_payload', type: 'jsonb', nullable: true })
    redactedPayload?: Record<string, unknown> | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_template_revisions' })
@Unique({ name: 'marketing_template_revisions_version_uq', properties: ['tenantId', 'organizationId', 'templateKind', 'templateId', 'versionNumber'] })
@Index({ name: 'marketing_template_revisions_template_idx', properties: ['tenantId', 'organizationId', 'templateId'] })
export class MarketingTemplateRevision {
    [OptionalProps]?: 'createdAt' | 'changeSummary' | 'createdBy' | 'restoredFromVersion';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'template_id', type: 'uuid' })
    templateId!: string;
    @Property({ name: 'template_kind', type: 'text' })
    templateKind!: 'email' | 'form';
    @Property({ name: 'version_number', type: 'integer' })
    versionNumber!: number;
    @Property({ name: 'snapshot_json', type: 'jsonb' })
    snapshotJson!: Record<string, unknown>;
    @Property({ name: 'change_summary', type: 'text', nullable: true })
    changeSummary?: string | null;
    @Property({ name: 'created_by', type: 'uuid', nullable: true })
    createdBy?: string | null;
    @Property({ name: 'restored_from_version', type: 'integer', nullable: true })
    restoredFromVersion?: number | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_migration_runs' })
@Index({ name: 'marketing_migration_runs_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
export class MarketingMigrationRun {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'connectionMode' | 'sourceConnectionRef' | 'rawArchiveStorageKey' | 'salesChannelId' | 'createdByUserId' | 'progressJson' | 'summaryJson' | 'conflictPolicy' | 'missingConsentPolicy' | 'includeContacts' | 'includeLists' | 'includeTemplates' | 'stopRequested' | 'completedAt' | 'rolledBackAt' | 'credentialsErasedAt' | 'archiveDeletedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    provider!: 'klaviyo' | 'mailchimp' | 'brevo' | 'hubspot';
    @Property({ name: 'connection_mode', type: 'text' })
    connectionMode: 'api' | 'upload' = 'upload';
    @Property({ type: 'text' })
    status: string = 'draft';
    @Property({ name: 'source_connection_ref', type: 'text', nullable: true })
    sourceConnectionRef?: string | null;
    @Property({ name: 'raw_archive_storage_key', type: 'text', nullable: true })
    rawArchiveStorageKey?: string | null;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'created_by_user_id', type: 'uuid', nullable: true })
    createdByUserId?: string | null;
    @Property({ name: 'include_contacts', type: 'boolean', default: true })
    includeContacts: boolean = true;
    @Property({ name: 'include_lists', type: 'boolean', default: true })
    includeLists: boolean = true;
    @Property({ name: 'include_templates', type: 'boolean', default: true })
    includeTemplates: boolean = true;
    @Property({ name: 'conflict_policy', type: 'text' })
    conflictPolicy: string = 'merge_empty';
    @Property({ name: 'missing_consent_policy', type: 'text' })
    missingConsentPolicy: string = 'unrecorded';
    @Property({ name: 'stop_requested', type: 'boolean', default: false })
    stopRequested: boolean = false;
    @Property({ name: 'progress_json', type: 'jsonb', nullable: true })
    progressJson?: Record<string, unknown> | null;
    @Property({ name: 'summary_json', type: 'jsonb', nullable: true })
    summaryJson?: Record<string, unknown> | null;
    @Property({ name: 'completed_at', type: Date, nullable: true })
    completedAt?: Date | null;
    @Property({ name: 'rolled_back_at', type: Date, nullable: true })
    rolledBackAt?: Date | null;
    @Property({ name: 'credentials_erased_at', type: Date, nullable: true })
    credentialsErasedAt?: Date | null;
    @Property({ name: 'archive_deleted_at', type: Date, nullable: true })
    archiveDeletedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_migration_items' })
@Index({ name: 'marketing_migration_items_run_idx', properties: ['tenantId', 'organizationId', 'migrationRunId'] })
@Index({ name: 'marketing_migration_items_email_hash_idx', properties: ['tenantId', 'organizationId', 'emailHash'] })
export class MarketingMigrationItem {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'sourceEmail' | 'sourcePhone' | 'emailHash' | 'phoneHash' | 'rawSourcePayload' | 'personId' | 'createdRecordId' | 'conflictKind' | 'decision' | 'status' | 'errorCode';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'migration_run_id', type: 'uuid' })
    migrationRunId!: string;
    @Property({ type: 'text' })
    phase!: 'suppression' | 'contact' | 'list' | 'template';
    @Property({ name: 'source_email', type: 'text', nullable: true })
    sourceEmail?: string | null;
    @Property({ name: 'source_phone', type: 'text', nullable: true })
    sourcePhone?: string | null;
    @Property({ name: 'email_hash', type: 'text', nullable: true })
    emailHash?: string | null;
    @Property({ name: 'phone_hash', type: 'text', nullable: true })
    phoneHash?: string | null;
    @Property({ name: 'raw_source_payload', type: 'jsonb', nullable: true })
    rawSourcePayload?: Record<string, unknown> | null;
    @Property({ name: 'person_id', type: 'uuid', nullable: true })
    personId?: string | null;
    @Property({ name: 'created_record_id', type: 'uuid', nullable: true })
    createdRecordId?: string | null;
    @Property({ name: 'conflict_kind', type: 'text', nullable: true })
    conflictKind?: string | null;
    @Property({ type: 'text', nullable: true })
    decision?: string | null;
    @Property({ type: 'text' })
    status: string = 'pending';
    @Property({ name: 'error_code', type: 'text', nullable: true })
    errorCode?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_journey_versions' })
@Unique({ name: 'marketing_journey_versions_number_uq', properties: ['tenantId', 'organizationId', 'campaignId', 'versionNumber'] })
@Index({ name: 'marketing_journey_versions_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
export class MarketingJourneyVersion {
    [OptionalProps]?: 'createdAt' | 'status' | 'canaryPercent' | 'shadowEnabled' | 'changeSummary' | 'createdBy' | 'publishedAt' | 'archivedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'version_number', type: 'integer' })
    versionNumber!: number;
    @Property({ type: 'text' })
    status: string = 'draft';
    @Property({ name: 'canary_percent', type: 'integer', default: 0 })
    canaryPercent: number = 0;
    @Property({ name: 'shadow_enabled', type: 'boolean', default: false })
    shadowEnabled: boolean = false;
    @Property({ name: 'definition_json', type: 'jsonb' })
    definitionJson!: Record<string, unknown>;
    @Property({ name: 'change_summary', type: 'text', nullable: true })
    changeSummary?: string | null;
    @Property({ name: 'created_by', type: 'uuid', nullable: true })
    createdBy?: string | null;
    @Property({ name: 'published_at', type: Date, nullable: true })
    publishedAt?: Date | null;
    @Property({ name: 'archived_at', type: Date, nullable: true })
    archivedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_shadow_run_entries' })
@Index({ name: 'marketing_shadow_run_entries_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId', 'createdAt'] })
@Index({ name: 'marketing_shadow_run_entries_email_hash_idx', properties: ['tenantId', 'organizationId', 'emailHash'] })
export class MarketingShadowRunEntry {
    [OptionalProps]?: 'createdAt' | 'recipientEmail' | 'emailHash' | 'renderedPreviewJson' | 'personId' | 'stepId' | 'channel' | 'plannedSendAt' | 'decision' | 'reasonCode' | 'journeyVersionId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'campaign_id', type: 'uuid' })
    campaignId!: string;
    @Property({ name: 'journey_version_id', type: 'uuid', nullable: true })
    journeyVersionId?: string | null;
    @Property({ name: 'person_id', type: 'uuid', nullable: true })
    personId?: string | null;
    @Property({ name: 'recipient_email', type: 'text', nullable: true })
    recipientEmail?: string | null;
    @Property({ name: 'email_hash', type: 'text', nullable: true })
    emailHash?: string | null;
    @Property({ name: 'step_id', type: 'text', nullable: true })
    stepId?: string | null;
    @Property({ type: 'text', nullable: true })
    channel?: string | null;
    @Property({ name: 'planned_send_at', type: Date, nullable: true })
    plannedSendAt?: Date | null;
    @Property({ type: 'text' })
    decision: string = 'would_send';
    @Property({ name: 'reason_code', type: 'text', nullable: true })
    reasonCode?: string | null;
    @Property({ name: 'rendered_preview_json', type: 'jsonb', nullable: true })
    renderedPreviewJson?: Record<string, unknown> | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_sender_pools' })
@Index({ name: 'marketing_sender_pools_scope_idx', properties: ['tenantId', 'organizationId'] })
export class MarketingSenderPool {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'poolType' | 'communicationChannelId' | 'fallbackChannelId' | 'salesChannelIdsJson' | 'campaignCategoriesJson' | 'sendingDomain' | 'bimiStatus' | 'vmcStatus' | 'vmcExpiresAt' | 'bimiLogoSvg' | 'postmasterCredentialRef' | 'sndsCredentialRef' | 'postmasterReputation' | 'sndsStatus' | 'spamRateJson' | 'reputationSyncedAt' | 'circuitStatus' | 'circuitMode' | 'hardBounceThreshold' | 'complaintThreshold' | 'windowMinutes' | 'minAttempts' | 'softResumeUntil' | 'trippedAt';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    name!: string;
    @Property({ name: 'pool_type', type: 'text' })
    poolType: 'transactional' | 'marketing' = 'marketing';
    @Property({ name: 'communication_channel_id', type: 'uuid', nullable: true })
    communicationChannelId?: string | null;
    @Property({ name: 'fallback_channel_id', type: 'uuid', nullable: true })
    fallbackChannelId?: string | null;
    @Property({ name: 'sales_channel_ids_json', type: 'jsonb', nullable: true })
    salesChannelIdsJson?: string[] | null;
    @Property({ name: 'campaign_categories_json', type: 'jsonb', nullable: true })
    campaignCategoriesJson?: string[] | null;
    @Property({ name: 'sending_domain', type: 'text', nullable: true })
    sendingDomain?: string | null;
    @Property({ name: 'bimi_status', type: 'text', nullable: true })
    bimiStatus?: string | null;
    @Property({ name: 'vmc_status', type: 'text', nullable: true })
    vmcStatus?: string | null;
    @Property({ name: 'vmc_expires_at', type: Date, nullable: true })
    vmcExpiresAt?: Date | null;
    @Property({ name: 'bimi_logo_svg', type: 'text', nullable: true })
    bimiLogoSvg?: string | null;
    @Property({ name: 'postmaster_credential_ref', type: 'text', nullable: true })
    postmasterCredentialRef?: string | null;
    @Property({ name: 'snds_credential_ref', type: 'text', nullable: true })
    sndsCredentialRef?: string | null;
    @Property({ name: 'postmaster_reputation', type: 'text', nullable: true })
    postmasterReputation?: string | null;
    @Property({ name: 'snds_status', type: 'text', nullable: true })
    sndsStatus?: string | null;
    @Property({ name: 'spam_rate_json', type: 'jsonb', nullable: true })
    spamRateJson?: Array<{
        day: string;
        rate: number;
    }> | null;
    @Property({ name: 'reputation_synced_at', type: Date, nullable: true })
    reputationSyncedAt?: Date | null;
    @Property({ name: 'circuit_status', type: 'text' })
    circuitStatus: string = 'ok';
    @Property({ name: 'circuit_mode', type: 'text' })
    circuitMode: string = 'auto_pause';
    @Property({ name: 'hard_bounce_threshold', type: 'float', default: 0.05 })
    hardBounceThreshold: number = 0.05;
    @Property({ name: 'complaint_threshold', type: 'float', default: 0.003 })
    complaintThreshold: number = 0.003;
    @Property({ name: 'window_minutes', type: 'integer', default: 15 })
    windowMinutes: number = 15;
    @Property({ name: 'min_attempts', type: 'integer', default: 100 })
    minAttempts: number = 100;
    @Property({ name: 'soft_resume_until', type: Date, nullable: true })
    softResumeUntil?: Date | null;
    @Property({ name: 'tripped_at', type: Date, nullable: true })
    trippedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_circuit_breaker_events' })
@Index({ name: 'marketing_circuit_breaker_events_pool_idx', properties: ['tenantId', 'organizationId', 'senderPoolId', 'createdAt'] })
export class MarketingCircuitBreakerEvent {
    [OptionalProps]?: 'createdAt' | 'eventKind' | 'hardBounceRate' | 'complaintRate' | 'attempts' | 'sampleErrorSummary' | 'topTriggersJson' | 'pausedCampaignIdsJson' | 'operatorNote' | 'createdBy';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sender_pool_id', type: 'uuid' })
    senderPoolId!: string;
    @Property({ name: 'event_kind', type: 'text' })
    eventKind: string = 'tripped';
    @Property({ name: 'hard_bounce_rate', type: 'float', default: 0 })
    hardBounceRate: number = 0;
    @Property({ name: 'complaint_rate', type: 'float', default: 0 })
    complaintRate: number = 0;
    @Property({ type: 'integer', default: 0 })
    attempts: number = 0;
    @Property({ name: 'sample_error_summary', type: 'text', nullable: true })
    sampleErrorSummary?: string | null;
    @Property({ name: 'top_triggers_json', type: 'jsonb', nullable: true })
    topTriggersJson?: Array<Record<string, unknown>> | null;
    @Property({ name: 'paused_campaign_ids_json', type: 'jsonb', nullable: true })
    pausedCampaignIdsJson?: string[] | null;
    @Property({ name: 'operator_note', type: 'text', nullable: true })
    operatorNote?: string | null;
    @Property({ name: 'created_by', type: 'uuid', nullable: true })
    createdBy?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
@Entity({ tableName: 'marketing_playbook_installs' })
@Index({ name: 'marketing_playbook_installs_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
export class MarketingPlaybookInstall {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'salesChannelId' | 'installedByUserId' | 'artifactManifestJson' | 'internalManifestChecksum' | 'uninstalledAt' | 'sourceKind' | 'playbookVersion';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'playbook_id', type: 'text' })
    playbookId!: string;
    @Property({ name: 'playbook_version', type: 'text' })
    playbookVersion: string = '1.0.0';
    @Property({ name: 'source_kind', type: 'text' })
    sourceKind: 'catalog' | 'blueprint' = 'catalog';
    @Property({ name: 'status', type: 'text' })
    status: 'installed' | 'uninstalled' = 'installed';
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ name: 'installed_by_user_id', type: 'uuid', nullable: true })
    installedByUserId?: string | null;
    @Property({ name: 'artifact_manifest_json', type: 'jsonb', nullable: true })
    artifactManifestJson?: Record<string, unknown> | null;
    @Property({ name: 'internal_manifest_checksum', type: 'text', nullable: true })
    internalManifestChecksum?: string | null;
    @Property({ name: 'uninstalled_at', type: Date, nullable: true })
    uninstalledAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_push_subscriptions' })
@Index({ name: 'marketing_push_subscriptions_scope_idx', properties: ['tenantId', 'organizationId', 'customerId'] })
@Index({ name: 'marketing_push_subscriptions_endpoint_hash_idx', properties: ['tenantId', 'organizationId', 'endpointHash'] })
export class MarketingPushSubscription {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'channelStatus' | 'optedInAt' | 'userAgentFamily' | 'browserFamily' | 'deviceClass' | 'contactEmail' | 'emailHash' | 'lastSeenAt' | 'prunedAt' | 'subscriptionRawJson' | 'salesChannelId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'customer_id', type: 'uuid' })
    customerId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'text' })
    endpoint!: string;
    @Property({ type: 'text' })
    p256dh!: string;
    @Property({ type: 'text' })
    auth!: string;
    @Property({ name: 'subscription_raw_json', type: 'jsonb', nullable: true })
    subscriptionRawJson?: Record<string, unknown> | null;
    @Property({ name: 'contact_email', type: 'text', nullable: true })
    contactEmail?: string | null;
    @Property({ name: 'email_hash', type: 'text', nullable: true })
    emailHash?: string | null;
    @Property({ name: 'endpoint_hash', type: 'text' })
    endpointHash!: string;
    @Property({ name: 'channel_status', type: 'text' })
    channelStatus: 'active' | 'unsubscribed' | 'gone' = 'active';
    @Property({ name: 'user_agent_family', type: 'text', nullable: true })
    userAgentFamily?: string | null;
    @Property({ name: 'browser_family', type: 'text', nullable: true })
    browserFamily?: string | null;
    @Property({ name: 'device_class', type: 'text', nullable: true })
    deviceClass?: string | null;
    @Property({ name: 'opted_in_at', type: Date, nullable: true })
    optedInAt?: Date | null;
    @Property({ name: 'last_seen_at', type: Date, nullable: true })
    lastSeenAt?: Date | null;
    @Property({ name: 'pruned_at', type: Date, nullable: true })
    prunedAt?: Date | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_whatsapp_templates' })
@Index({ name: 'marketing_whatsapp_templates_scope_idx', properties: ['tenantId', 'organizationId', 'name'] })
export class MarketingWhatsappTemplate {
    [OptionalProps]?: 'createdAt' | 'updatedAt' | 'status' | 'category' | 'language' | 'rejectionReason' | 'bodyPreview' | 'parameterLabelsJson' | 'metaWabaInternalRef' | 'salesChannelId';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ name: 'sales_channel_id', type: 'uuid', nullable: true })
    salesChannelId?: string | null;
    @Property({ type: 'text' })
    name!: string;
    @Property({ type: 'text' })
    language: string = 'en';
    @Property({ type: 'text' })
    category: 'marketing' | 'utility' | 'authentication' = 'utility';
    @Property({ type: 'text' })
    status: 'approved' | 'pending' | 'rejected' = 'pending';
    @Property({ name: 'rejection_reason', type: 'text', nullable: true })
    rejectionReason?: string | null;
    @Property({ name: 'body_preview', type: 'text', nullable: true })
    bodyPreview?: string | null;
    @Property({ name: 'parameter_labels_json', type: 'jsonb', nullable: true })
    parameterLabelsJson?: string[] | null;
    @Property({ name: 'meta_waba_internal_ref', type: 'text', nullable: true })
    metaWabaInternalRef?: string | null;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
    @Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() })
    updatedAt!: Date;
}
@Entity({ tableName: 'marketing_sla_snapshots' })
@Index({ name: 'marketing_sla_snapshots_scope_idx', properties: ['tenantId', 'organizationId', 'capturedAt'] })
export class MarketingSlaSnapshot {
    [OptionalProps]?: 'createdAt' | 'channel' | 'p50Ms' | 'p95Ms' | 'p99Ms' | 'waiting' | 'active' | 'delayed' | 'headroomPercent' | 'aimdState' | 'aimdRatePercent' | 'lostMessages' | 'queueMode' | 'metricsJson' | 'workerHostInternal';
    @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
    id!: string;
    @Property({ name: 'tenant_id', type: 'uuid' })
    tenantId!: string;
    @Property({ name: 'organization_id', type: 'uuid' })
    organizationId!: string;
    @Property({ type: 'text' })
    channel: string = 'all';
    @Property({ name: 'p50_ms', type: 'int', default: 0 })
    p50Ms: number = 0;
    @Property({ name: 'p95_ms', type: 'int', default: 0 })
    p95Ms: number = 0;
    @Property({ name: 'p99_ms', type: 'int', default: 0 })
    p99Ms: number = 0;
    @Property({ type: 'int', default: 0 })
    waiting: number = 0;
    @Property({ type: 'int', default: 0 })
    active: number = 0;
    @Property({ type: 'int', default: 0 })
    delayed: number = 0;
    @Property({ name: 'headroom_percent', type: 'int', default: 100 })
    headroomPercent: number = 100;
    @Property({ name: 'aimd_state', type: 'text' })
    aimdState: 'nominal' | 'throttled' | 'recovering' = 'nominal';
    @Property({ name: 'aimd_rate_percent', type: 'int', default: 100 })
    aimdRatePercent: number = 100;
    @Property({ name: 'lost_messages', type: 'int', default: 0 })
    lostMessages: number = 0;
    @Property({ name: 'queue_mode', type: 'text' })
    queueMode: 'redis' | 'local' = 'local';
    @Property({ name: 'metrics_json', type: 'jsonb', nullable: true })
    metricsJson?: Record<string, unknown> | null;
    @Property({ name: 'worker_host_internal', type: 'text', nullable: true })
    workerHostInternal?: string | null;
    @Property({ name: 'captured_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    capturedAt!: Date;
    @Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() })
    createdAt!: Date;
}
