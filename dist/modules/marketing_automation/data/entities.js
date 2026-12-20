var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11, _12, _13, _14, _15, _16, _17, _18, _19, _20, _21, _22, _23, _24, _25, _26, _27, _28, _29, _30, _31, _32, _33, _34, _35, _36, _37, _38, _39, _40, _41, _42, _43, _44, _45, _46, _47, _48, _49, _50, _51, _52, _53, _54, _55, _56, _57, _58, _59, _60, _61, _62, _63, _64, _65, _66, _67, _68, _69, _70, _71, _72, _73, _74, _75, _76, _77, _78, _79, _80, _81, _82, _83, _84, _85, _86, _87, _88, _89, _90, _91, _92, _93, _94, _95, _96, _97, _98, _99, _100, _101, _102, _103, _104, _105, _106, _107, _108, _109, _110, _111, _112, _113, _114, _115, _116, _117, _118, _119, _120, _121, _122, _123, _124, _125, _126, _127, _128, _129, _130, _131, _132, _133, _134, _135, _136, _137, _138, _139, _140, _141, _142, _143, _144, _145, _146, _147, _148, _149, _150, _151, _152, _153, _154, _155, _156, _157, _158, _159, _160, _161, _162, _163, _164, _165, _166, _167, _168, _169, _170, _171, _172, _173, _174, _175, _176, _177, _178, _179, _180, _181, _182, _183, _184, _185, _186, _187, _188, _189, _190, _191, _192, _193, _194, _195, _196, _197, _198, _199, _200, _201, _202, _203, _204, _205, _206, _207, _208, _209, _210, _211, _212, _213, _214, _215, _216, _217, _218, _219, _220, _221, _222, _223, _224, _225, _226, _227, _228, _229, _230, _231, _232, _233, _234, _235, _236, _237, _238, _239, _240, _241, _242, _243, _244, _245, _246, _247, _248, _249, _250, _251, _252, _253, _254, _255, _256, _257, _258, _259, _260, _261, _262;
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
let MarketingCampaign = class MarketingCampaign {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingCampaign.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaign.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaign.prototype, "tenantId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingCampaign.prototype, "name", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaign.prototype, "description", void 0);
__decorate([
    Property({ name: 'breaker_reset_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaign.prototype, "breakerResetAt", void 0);
__decorate([
    Property({ name: 'breaker_tripped_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaign.prototype, "breakerTrippedAt", void 0);
__decorate([
    Property({ name: 'is_enabled', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingCampaign.prototype, "isEnabled", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_c = typeof Record !== "undefined" && Record) === "function" ? _c : Object)
], MarketingCampaign.prototype, "definition", void 0);
__decorate([
    Property({ type: 'text', default: 'journey' }),
    __metadata("design:type", String)
], MarketingCampaign.prototype, "mode", void 0);
__decorate([
    Property({ name: 'broadcast_config', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaign.prototype, "broadcastConfig", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaign.prototype, "origin", void 0);
__decorate([
    Property({ name: 'reviewed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaign.prototype, "reviewedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_f = typeof Date !== "undefined" && Date) === "function" ? _f : Object)
], MarketingCampaign.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_g = typeof Date !== "undefined" && Date) === "function" ? _g : Object)
], MarketingCampaign.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaign.prototype, "deletedAt", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaign.prototype, "salesChannelId", void 0);
MarketingCampaign = __decorate([
    Entity({ tableName: 'marketing_campaigns' }),
    Index({ name: 'mkt_campaigns_scope_enabled_idx', properties: ['tenantId', 'organizationId', 'isEnabled'] }),
    Index({ name: 'mkt_campaigns_scope_deleted_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
], MarketingCampaign);
export { MarketingCampaign };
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
let MarketingCampaignTrigger = class MarketingCampaignTrigger {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingCampaignTrigger.prototype, "id", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignTrigger.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignTrigger.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignTrigger.prototype, "tenantId", void 0);
__decorate([
    Property({ type: 'text', default: 'event' }),
    __metadata("design:type", String)
], MarketingCampaignTrigger.prototype, "kind", void 0);
__decorate([
    Property({ name: 'event_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignTrigger.prototype, "eventId", void 0);
__decorate([
    Property({ name: 'schedule_value', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignTrigger.prototype, "scheduleValue", void 0);
__decorate([
    Property({ name: 'reentry_after_days', type: 'integer', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignTrigger.prototype, "reentryAfterDays", void 0);
__decorate([
    Property({ name: 'sweep_source', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignTrigger.prototype, "sweepSource", void 0);
__decorate([
    Property({ name: 'sweep_params', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignTrigger.prototype, "sweepParams", void 0);
__decorate([
    Property({ name: 'last_swept_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignTrigger.prototype, "lastSweptAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_l = typeof Date !== "undefined" && Date) === "function" ? _l : Object)
], MarketingCampaignTrigger.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_m = typeof Date !== "undefined" && Date) === "function" ? _m : Object)
], MarketingCampaignTrigger.prototype, "updatedAt", void 0);
MarketingCampaignTrigger = __decorate([
    Entity({ tableName: 'marketing_campaign_triggers' }),
    Unique({ name: 'mkt_triggers_campaign_event_uq', properties: ['campaignId', 'eventId'] }),
    Index({ name: 'mkt_triggers_lookup_idx', properties: ['tenantId', 'organizationId', 'eventId'] }),
    Index({ name: 'mkt_triggers_kind_idx', properties: ['tenantId', 'organizationId', 'kind'] })
], MarketingCampaignTrigger);
export { MarketingCampaignTrigger };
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
let MarketingCampaignRun = class MarketingCampaignRun {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingCampaignRun.prototype, "id", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignRun.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignRun.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignRun.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'trigger_event_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingCampaignRun.prototype, "triggerEventId", void 0);
__decorate([
    Property({ name: 'occurrence_key', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "occurrenceKey", void 0);
__decorate([
    Property({ name: 'variant_choices', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "variantChoices", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_p = typeof Record !== "undefined" && Record) === "function" ? _p : Object)
], MarketingCampaignRun.prototype, "context", void 0);
__decorate([
    Property({ name: 'trigger_context', type: 'json', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "triggerContext", void 0);
__decorate([
    Property({ name: 'current_step_index', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], MarketingCampaignRun.prototype, "currentStepIndex", void 0);
__decorate([
    Property({ name: 'current_step_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "currentStepId", void 0);
__decorate([
    Property({ name: 'step_log', type: 'jsonb', default: '[]' }),
    __metadata("design:type", Array)
], MarketingCampaignRun.prototype, "stepLog", void 0);
__decorate([
    Property({ type: 'text', default: 'running' }),
    __metadata("design:type", String)
], MarketingCampaignRun.prototype, "status", void 0);
__decorate([
    Property({ name: 'resume_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "resumeAt", void 0);
__decorate([
    Property({ name: 'claimed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "claimedAt", void 0);
__decorate([
    Property({ name: 'claim_token', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "claimToken", void 0);
__decorate([
    Property({ type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], MarketingCampaignRun.prototype, "attempts", void 0);
__decorate([
    Property({ name: 'last_error', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "lastError", void 0);
__decorate([
    Property({ name: 'next_retry_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "nextRetryAt", void 0);
__decorate([
    Property({ name: 'started_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_u = typeof Date !== "undefined" && Date) === "function" ? _u : Object)
], MarketingCampaignRun.prototype, "startedAt", void 0);
__decorate([
    Property({ name: 'completed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "completedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_w = typeof Date !== "undefined" && Date) === "function" ? _w : Object)
], MarketingCampaignRun.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_x = typeof Date !== "undefined" && Date) === "function" ? _x : Object)
], MarketingCampaignRun.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'pinned_template_version_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "pinnedTemplateVersionId", void 0);
__decorate([
    Property({ name: 'pinned_journey_version_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRun.prototype, "pinnedJourneyVersionId", void 0);
MarketingCampaignRun = __decorate([
    Entity({ tableName: 'marketing_campaign_runs' })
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
    ,
    Index({
        name: 'marketing_runs_active_subject_uniq',
        expression: `create unique index "marketing_runs_active_subject_uniq" on "marketing_campaign_runs" ("tenant_id", "organization_id", "campaign_id", "subject_entity_id") where subject_entity_id is not null and status in ('running', 'waiting', 'claimed')`,
    }),
    Index({
        name: 'marketing_runs_occurrence_uniq',
        expression: 'create unique index "marketing_runs_occurrence_uniq" on "marketing_campaign_runs" ("tenant_id", "organization_id", "campaign_id", "occurrence_key") where occurrence_key is not null',
    }),
    Index({ name: 'mkt_runs_due_idx', properties: ['resumeAt', 'status'] }),
    Index({ name: 'mkt_runs_entry_idx', properties: ['campaignId', 'subjectEntityId', 'status'] }),
    Index({ name: 'mkt_runs_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
    /**
     * Runs BY SUBJECT, which no existing index answers.
     *
     * `mkt_runs_entry_idx` leads with `campaign_id`, so the three queries that ask about a person across all
     * campaigns cannot use it: the dispatch-depth budget (`countRunsStartedSince`, run once per candidate on every
     * sweep), the engagement aggregate in the subject document, and the send-hour histogram. `EXPLAIN` on the first
     * showed a sequential scan of the whole table.
     */
    ,
    Index({ name: 'mkt_runs_subject_window_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'startedAt'] })
], MarketingCampaignRun);
export { MarketingCampaignRun };
/**
 * Append-only record of a dispatch that could not be processed at all.
 *
 * Scope columns are nullable because a malformed payload may not identify either. `updatedAt`
 * exists only for uniformity with the repo's column convention and is never written — this is
 * not a user-editable entity.
 */
let MarketingDispatchDeadLetter = class MarketingDispatchDeadLetter {
    constructor() {
        this.attempts = 1;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingDispatchDeadLetter.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "tenantId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingDispatchDeadLetter.prototype, "source", void 0);
__decorate([
    Property({ name: 'event_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "eventId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "campaignId", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_y = typeof Record !== "undefined" && Record) === "function" ? _y : Object)
], MarketingDispatchDeadLetter.prototype, "payload", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingDispatchDeadLetter.prototype, "error", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_z = typeof Date !== "undefined" && Date) === "function" ? _z : Object)
], MarketingDispatchDeadLetter.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_0 = typeof Date !== "undefined" && Date) === "function" ? _0 : Object)
], MarketingDispatchDeadLetter.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'job_type', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "jobType", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "provider", void 0);
__decorate([
    Property({ type: 'integer', default: 1 }),
    __metadata("design:type", Number)
], MarketingDispatchDeadLetter.prototype, "attempts", void 0);
__decorate([
    Property({ name: 'error_code_normalized', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "errorCodeNormalized", void 0);
__decorate([
    Property({ name: 'encrypted_replay_envelope', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "encryptedReplayEnvelope", void 0);
__decorate([
    Property({ name: 'envelope_expires_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "envelopeExpiresAt", void 0);
__decorate([
    Property({ name: 'envelope_erased_reason', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "envelopeErasedReason", void 0);
__decorate([
    Property({ name: 'dismissed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "dismissedAt", void 0);
__decorate([
    Property({ name: 'replayed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingDispatchDeadLetter.prototype, "replayedAt", void 0);
MarketingDispatchDeadLetter = __decorate([
    Entity({ tableName: 'marketing_dispatch_dead_letters' }),
    Index({ name: 'mkt_dead_letters_created_idx', properties: ['createdAt'] })
], MarketingDispatchDeadLetter);
export { MarketingDispatchDeadLetter };
/**
 * One outbound message a campaign sent, per subject per channel.
 *
 * Exists so volume can be capped ACROSS campaigns: a frequency cap that only counted sends
 * within its own campaign would let five campaigns each politely send one message and still
 * bury the customer. This is also the table a delivery/funnel report reads, which is why it
 * records suppressions rather than silently dropping them.
 */
let MarketingMessageSend = class MarketingMessageSend {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingMessageSend.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMessageSend.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMessageSend.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingMessageSend.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingMessageSend.prototype, "runId", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMessageSend.prototype, "stepId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingMessageSend.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingMessageSend.prototype, "channel", void 0);
__decorate([
    Property({ type: 'text', default: 'sent' }),
    __metadata("design:type", String)
], MarketingMessageSend.prototype, "status", void 0);
__decorate([
    Property({ name: 'suppression_reason', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMessageSend.prototype, "suppressionReason", void 0);
__decorate([
    Property({ name: 'sent_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_4 = typeof Date !== "undefined" && Date) === "function" ? _4 : Object)
], MarketingMessageSend.prototype, "sentAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_5 = typeof Date !== "undefined" && Date) === "function" ? _5 : Object)
], MarketingMessageSend.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_6 = typeof Date !== "undefined" && Date) === "function" ? _6 : Object)
], MarketingMessageSend.prototype, "updatedAt", void 0);
MarketingMessageSend = __decorate([
    Entity({ tableName: 'marketing_message_sends' }),
    Index({ name: 'mkt_sends_subject_window_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'sentAt'] }),
    Index({ name: 'mkt_sends_campaign_idx', properties: ['campaignId', 'sentAt'] })
    /**
     * The index the highest-QPS path in this module needs.
     *
     * Every open and every click looks this row up by `(run_id, step_id)` — the tracking token carries those and
     * nothing else. Neither existing index leads with `run_id`, so `EXPLAIN` showed the lookup taking the
     * `(tenant_id, organization_id)` prefix of the subject index and leaving `run_id` as a FILTER: a scan of the
     * tenant's entire send history per pixel fetch. Tracking tokens never expire, by design — they have to keep
     * working from a mail archive — so opens keep arriving indefinitely and this path only gets busier.
     */
    ,
    Index({ name: 'mkt_sends_run_step_idx', properties: ['runId', 'stepId'] })
], MarketingMessageSend);
export { MarketingMessageSend };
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
let MarketingMessageSendEvent = class MarketingMessageSendEvent {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingMessageSendEvent.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMessageSendEvent.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMessageSendEvent.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMessageSendEvent.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMessageSendEvent.prototype, "runId", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingMessageSendEvent.prototype, "stepId", void 0);
__decorate([
    Property({ name: 'send_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingMessageSendEvent.prototype, "sendId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingMessageSendEvent.prototype, "type", void 0);
__decorate([
    Property({ name: 'link_url', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMessageSendEvent.prototype, "linkUrl", void 0);
__decorate([
    Property({ name: 'occurred_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_7 = typeof Date !== "undefined" && Date) === "function" ? _7 : Object)
], MarketingMessageSendEvent.prototype, "occurredAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_8 = typeof Date !== "undefined" && Date) === "function" ? _8 : Object)
], MarketingMessageSendEvent.prototype, "createdAt", void 0);
MarketingMessageSendEvent = __decorate([
    Entity({ tableName: 'marketing_message_send_events' }),
    Index({ name: 'mkt_send_events_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId', 'type'] }),
    Index({ name: 'mkt_send_events_run_step_idx', properties: ['tenantId', 'organizationId', 'runId', 'stepId'] }),
    Index({ name: 'mkt_send_events_send_idx', properties: ['sendId', 'type'] })
], MarketingMessageSendEvent);
export { MarketingMessageSendEvent };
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
let MarketingCustomerScoreEntry = class MarketingCustomerScoreEntry {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingCustomerScoreEntry.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCustomerScoreEntry.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCustomerScoreEntry.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCustomerScoreEntry.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'integer' }),
    __metadata("design:type", Number)
], MarketingCustomerScoreEntry.prototype, "points", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCustomerScoreEntry.prototype, "reason", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingCustomerScoreEntry.prototype, "source", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCustomerScoreEntry.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCustomerScoreEntry.prototype, "runId", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCustomerScoreEntry.prototype, "stepId", void 0);
__decorate([
    Property({ name: 'rule_sequence', type: 'integer', nullable: true }),
    __metadata("design:type", Object)
], MarketingCustomerScoreEntry.prototype, "ruleSequence", void 0);
__decorate([
    Property({ name: 'occurred_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_9 = typeof Date !== "undefined" && Date) === "function" ? _9 : Object)
], MarketingCustomerScoreEntry.prototype, "occurredAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_10 = typeof Date !== "undefined" && Date) === "function" ? _10 : Object)
], MarketingCustomerScoreEntry.prototype, "createdAt", void 0);
MarketingCustomerScoreEntry = __decorate([
    Entity({ tableName: 'marketing_customer_score_entries' }),
    Index({ name: 'mkt_score_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] }),
    Index({ name: 'mkt_score_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
    /**
     * One entry per (run, step), enforced by the database.
     *
     * Partial, because a manual adjustment has no run and several of them are legitimate; a check in code
     * could not hold, since two workers handed the same redelivered job would both read "not awarded yet".
     */
    ,
    Index({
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
    ,
    Index({
        name: 'marketing_score_entry_rule_seq_uniq',
        expression: 'create unique index "marketing_score_entry_rule_seq_uniq" on "marketing_customer_score_entries" ("tenant_id", "organization_id", "subject_entity_id", "rule_sequence") where rule_sequence is not null',
    })
], MarketingCustomerScoreEntry);
export { MarketingCustomerScoreEntry };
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
let MarketingConsent = class MarketingConsent {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingConsent.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingConsent.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingConsent.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingConsent.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingConsent.prototype, "channel", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingConsent.prototype, "state", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingConsent.prototype, "reason", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingConsent.prototype, "source", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingConsent.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_11 = typeof Date !== "undefined" && Date) === "function" ? _11 : Object)
], MarketingConsent.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_12 = typeof Date !== "undefined" && Date) === "function" ? _12 : Object)
], MarketingConsent.prototype, "updatedAt", void 0);
MarketingConsent = __decorate([
    Entity({ tableName: 'marketing_consents' }),
    Index({
        name: 'marketing_consents_subject_channel_null_uq',
        expression: 'create unique index "marketing_consents_subject_channel_null_uq" on "marketing_consents" ("tenant_id", "organization_id", "subject_entity_id", "channel") where sales_channel_id is null',
    }),
    Index({
        name: 'marketing_consents_subject_channel_brand_uq',
        expression: 'create unique index "marketing_consents_subject_channel_brand_uq" on "marketing_consents" ("tenant_id", "organization_id", "subject_entity_id", "channel", "sales_channel_id") where sales_channel_id is not null',
    })
], MarketingConsent);
export { MarketingConsent };
/**
 * Append-only record of every consent change.
 *
 * Separate from the state above because the two answer different questions and have opposite access
 * patterns: the gate needs one current row per send, a regulator needs the whole history and never in a
 * hurry. Keeping them together would mean either an aggregate on the send path or a history that can be
 * overwritten — and a consent audit trail that can be overwritten is not an audit trail.
 */
let MarketingConsentEvent = class MarketingConsentEvent {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingConsentEvent.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingConsentEvent.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingConsentEvent.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingConsentEvent.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingConsentEvent.prototype, "channel", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingConsentEvent.prototype, "state", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingConsentEvent.prototype, "reason", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingConsentEvent.prototype, "source", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingConsentEvent.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'occurred_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_13 = typeof Date !== "undefined" && Date) === "function" ? _13 : Object)
], MarketingConsentEvent.prototype, "occurredAt", void 0);
MarketingConsentEvent = __decorate([
    Entity({ tableName: 'marketing_consent_events' }),
    Index({ name: 'mkt_consent_events_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
], MarketingConsentEvent);
export { MarketingConsentEvent };
/**
 * One NPS question put to one customer, and their answer if it came.
 *
 * The row is created when the question is SENT rather than when it is answered, so an unanswered survey is
 * visible: a response rate you cannot see is a response rate you will quietly assume is fine. Keyed by the
 * run and step that asked, which is what makes a retried step reuse the row instead of asking twice.
 */
let MarketingSurveyPrompt = class MarketingSurveyPrompt {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSurveyPrompt.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSurveyPrompt.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSurveyPrompt.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingSurveyPrompt.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSurveyPrompt.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSurveyPrompt.prototype, "runId", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingSurveyPrompt.prototype, "stepId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingSurveyPrompt.prototype, "question", void 0);
__decorate([
    Property({ type: 'integer', nullable: true }),
    __metadata("design:type", Object)
], MarketingSurveyPrompt.prototype, "score", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSurveyPrompt.prototype, "comment", void 0);
__decorate([
    Property({ name: 'asked_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_14 = typeof Date !== "undefined" && Date) === "function" ? _14 : Object)
], MarketingSurveyPrompt.prototype, "askedAt", void 0);
__decorate([
    Property({ name: 'sent_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSurveyPrompt.prototype, "sentAt", void 0);
__decorate([
    Property({ name: 'answered_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSurveyPrompt.prototype, "answeredAt", void 0);
MarketingSurveyPrompt = __decorate([
    Entity({ tableName: 'marketing_survey_prompts' }),
    Unique({ name: 'marketing_survey_prompts_step_uniq', properties: ['tenantId', 'organizationId', 'runId', 'stepId'] }),
    Index({ name: 'mkt_survey_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] }),
    Index({ name: 'mkt_survey_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
], MarketingSurveyPrompt);
export { MarketingSurveyPrompt };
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
let MarketingContentBlock = class MarketingContentBlock {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingContentBlock.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingContentBlock.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingContentBlock.prototype, "tenantId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingContentBlock.prototype, "key", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingContentBlock.prototype, "name", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingContentBlock.prototype, "html", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_17 = typeof Date !== "undefined" && Date) === "function" ? _17 : Object)
], MarketingContentBlock.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_18 = typeof Date !== "undefined" && Date) === "function" ? _18 : Object)
], MarketingContentBlock.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingContentBlock.prototype, "deletedAt", void 0);
MarketingContentBlock = __decorate([
    Entity({ tableName: 'marketing_content_blocks' })
    /**
     * Unique among LIVE blocks only.
     *
     * A plain unique constraint would burn a key on deletion: remove a footer by mistake and the word `footer`
     * is unusable for that tenant forever, with a duplicate-key error as the only explanation.
     */
    ,
    Index({
        name: 'marketing_content_blocks_key_uniq',
        expression: 'create unique index "marketing_content_blocks_key_uniq" on "marketing_content_blocks" ("tenant_id", "organization_id", "key") where deleted_at is null',
    }),
    Index({ name: 'mkt_content_blocks_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
], MarketingContentBlock);
export { MarketingContentBlock };
/**
 * A signed URL that lets something outside the platform start one campaign.
 *
 * The TOKEN is not stored — it is an HMAC over this row's id, so the URL can always be shown again and a
 * copy of the database yields nothing usable without the secret. Revocation is a column, checked on every
 * receipt, which is the part a derived token cannot do on its own.
 */
let MarketingInboundHook = class MarketingInboundHook {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingInboundHook.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInboundHook.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInboundHook.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInboundHook.prototype, "campaignId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingInboundHook.prototype, "name", void 0);
__decorate([
    Property({ name: 'revoked_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingInboundHook.prototype, "revokedAt", void 0);
__decorate([
    Property({ name: 'received_count', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingInboundHook.prototype, "receivedCount", void 0);
__decorate([
    Property({ name: 'last_received_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingInboundHook.prototype, "lastReceivedAt", void 0);
__decorate([
    Property({ name: 'last_outcome', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingInboundHook.prototype, "lastOutcome", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_22 = typeof Date !== "undefined" && Date) === "function" ? _22 : Object)
], MarketingInboundHook.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_23 = typeof Date !== "undefined" && Date) === "function" ? _23 : Object)
], MarketingInboundHook.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingInboundHook.prototype, "deletedAt", void 0);
MarketingInboundHook = __decorate([
    Entity({ tableName: 'marketing_inbound_hooks' }),
    Index({ name: 'mkt_inbound_hooks_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] }),
    Index({ name: 'mkt_inbound_hooks_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
], MarketingInboundHook);
export { MarketingInboundHook };
/**
 * What a campaign looked like after each save.
 *
 * Two jobs in one table, because they are the same data: the audit trail of who changed a campaign and
 * when, and the versions an author can go back to. Storing the state AFTER each save rather than before
 * means version 1 is the first save rather than a gap, and a restore is just another save.
 */
let MarketingCampaignRevision = class MarketingCampaignRevision {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingCampaignRevision.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignRevision.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignRevision.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignRevision.prototype, "campaignId", void 0);
__decorate([
    Property({ type: 'int' }),
    __metadata("design:type", Number)
], MarketingCampaignRevision.prototype, "version", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingCampaignRevision.prototype, "name", void 0);
__decorate([
    Property({ type: 'json' }),
    __metadata("design:type", typeof (_25 = typeof Record !== "undefined" && Record) === "function" ? _25 : Object)
], MarketingCampaignRevision.prototype, "definition", void 0);
__decorate([
    Property({ type: 'json' }),
    __metadata("design:type", Array)
], MarketingCampaignRevision.prototype, "triggers", void 0);
__decorate([
    Property({ name: 'actor_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRevision.prototype, "actorId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingCampaignRevision.prototype, "note", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRevision.prototype, "origin", void 0);
__decorate([
    Property({ name: 'reviewed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignRevision.prototype, "reviewedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_27 = typeof Date !== "undefined" && Date) === "function" ? _27 : Object)
], MarketingCampaignRevision.prototype, "createdAt", void 0);
MarketingCampaignRevision = __decorate([
    Entity({ tableName: 'marketing_campaign_revisions' }),
    Unique({ name: 'marketing_revisions_version_uniq', properties: ['tenantId', 'organizationId', 'campaignId', 'version'] }),
    Index({ name: 'mkt_revisions_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
], MarketingCampaignRevision);
export { MarketingCampaignRevision };
/**
 * One execution of a background job, with the numbers it produced.
 *
 * The question this answers is the morning-after one: did the sweep run at all, how many customers did it
 * look at, and how many did it enrol. Counters are jsonb because each job counts different things and a
 * column per counter would be a migration per job.
 */
let MarketingJobRun = class MarketingJobRun {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingJobRun.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingJobRun.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingJobRun.prototype, "tenantId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingJobRun.prototype, "kind", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingJobRun.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'started_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_28 = typeof Date !== "undefined" && Date) === "function" ? _28 : Object)
], MarketingJobRun.prototype, "startedAt", void 0);
__decorate([
    Property({ name: 'finished_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingJobRun.prototype, "finishedAt", void 0);
__decorate([
    Property({ type: 'text', default: 'running' }),
    __metadata("design:type", String)
], MarketingJobRun.prototype, "status", void 0);
__decorate([
    Property({ type: 'json', nullable: true }),
    __metadata("design:type", Object)
], MarketingJobRun.prototype, "counters", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingJobRun.prototype, "error", void 0);
MarketingJobRun = __decorate([
    Entity({ tableName: 'marketing_job_runs' }),
    Index({ name: 'mkt_job_runs_kind_idx', properties: ['tenantId', 'organizationId', 'kind', 'startedAt'] })
], MarketingJobRun);
export { MarketingJobRun };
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
let MarketingInboundRequest = class MarketingInboundRequest {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingInboundRequest.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInboundRequest.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInboundRequest.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'hook_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInboundRequest.prototype, "hookId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingInboundRequest.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingInboundRequest.prototype, "outcome", void 0);
__decorate([
    Property({ type: 'json', nullable: true }),
    __metadata("design:type", Object)
], MarketingInboundRequest.prototype, "body", void 0);
__decorate([
    Property({ name: 'body_bytes', type: 'integer' }),
    __metadata("design:type", Number)
], MarketingInboundRequest.prototype, "bodyBytes", void 0);
__decorate([
    Property({ name: 'received_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_32 = typeof Date !== "undefined" && Date) === "function" ? _32 : Object)
], MarketingInboundRequest.prototype, "receivedAt", void 0);
MarketingInboundRequest = __decorate([
    Entity({ tableName: 'marketing_inbound_requests' }),
    Index({ name: 'mkt_inbound_requests_hook_idx', properties: ['tenantId', 'organizationId', 'hookId', 'receivedAt'] }),
    Index({ name: 'mkt_inbound_requests_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
], MarketingInboundRequest);
export { MarketingInboundRequest };
/**
 * One customer's referral code.
 *
 * One live code per customer, not per campaign: a person hands out their code, and a second code for the same
 * person would split the credit for the same word of mouth. Unique among LIVE rows so a revoked code's
 * characters are not burnt forever.
 */
let MarketingReferralCode = class MarketingReferralCode {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingReferralCode.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingReferralCode.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingReferralCode.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'referrer_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralCode.prototype, "referrerEntityId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingReferralCode.prototype, "code", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_33 = typeof Date !== "undefined" && Date) === "function" ? _33 : Object)
], MarketingReferralCode.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_34 = typeof Date !== "undefined" && Date) === "function" ? _34 : Object)
], MarketingReferralCode.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralCode.prototype, "deletedAt", void 0);
MarketingReferralCode = __decorate([
    Entity({ tableName: 'marketing_referral_codes' }),
    Index({
        name: 'marketing_referral_code_uniq',
        expression: 'create unique index "marketing_referral_code_uniq" on "marketing_referral_codes" ("tenant_id", "organization_id", "code") where deleted_at is null',
    }),
    Index({
        name: 'marketing_referral_referrer_uniq',
        expression: 'create unique index "marketing_referral_referrer_uniq" on "marketing_referral_codes" ("tenant_id", "organization_id", "referrer_entity_id") where deleted_at is null',
    })
], MarketingReferralCode);
export { MarketingReferralCode };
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
let MarketingReferralRedemption = class MarketingReferralRedemption {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingReferralRedemption.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingReferralRedemption.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingReferralRedemption.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'code_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingReferralRedemption.prototype, "codeId", void 0);
__decorate([
    Property({ name: 'referrer_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "referrerEntityId", void 0);
__decorate([
    Property({ name: 'referred_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "referredEntityId", void 0);
__decorate([
    Property({ type: 'text', default: 'pending' }),
    __metadata("design:type", String)
], MarketingReferralRedemption.prototype, "status", void 0);
__decorate([
    Property({ name: 'order_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "orderId", void 0);
__decorate([
    Property({ name: 'order_total', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "orderTotal", void 0);
__decorate([
    Property({ name: 'converted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "convertedAt", void 0);
__decorate([
    Property({ name: 'reward_status', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "rewardStatus", void 0);
__decorate([
    Property({ name: 'referred_coupon_code', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "referredCouponCode", void 0);
__decorate([
    Property({ name: 'referrer_coupon_code', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "referrerCouponCode", void 0);
__decorate([
    Property({ name: 'fraud_reason', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "fraudReason", void 0);
__decorate([
    Property({ name: 'hold_until', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingReferralRedemption.prototype, "holdUntil", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_38 = typeof Date !== "undefined" && Date) === "function" ? _38 : Object)
], MarketingReferralRedemption.prototype, "createdAt", void 0);
MarketingReferralRedemption = __decorate([
    Entity({ tableName: 'marketing_referral_redemptions' }),
    Index({
        name: 'marketing_referral_referred_uniq',
        expression: 'create unique index "marketing_referral_referred_uniq" on "marketing_referral_redemptions" ("tenant_id", "organization_id", "referred_entity_id")',
    }),
    Index({ name: 'mkt_referral_redemptions_code_idx', properties: ['tenantId', 'organizationId', 'codeId'] }),
    Index({ name: 'mkt_referral_redemptions_status_idx', properties: ['tenantId', 'organizationId', 'status'] })
], MarketingReferralRedemption);
export { MarketingReferralRedemption };
/**
 * A named audience expression, reusable across campaigns.
 *
 * The expression is the SAME `business_rules` condition tree a campaign audience uses — there is no second
 * condition language here, and that is the whole reason a segment is cheap: membership is already computable
 * for any subject document, and narrowing already knows how to push down the parts it can.
 */
let MarketingSegment = class MarketingSegment {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSegment.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSegment.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSegment.prototype, "tenantId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingSegment.prototype, "slug", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingSegment.prototype, "name", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSegment.prototype, "description", void 0);
__decorate([
    Property({ type: 'json', nullable: true }),
    __metadata("design:type", Object)
], MarketingSegment.prototype, "expression", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSegment.prototype, "origin", void 0);
__decorate([
    Property({ name: 'reviewed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSegment.prototype, "reviewedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_41 = typeof Date !== "undefined" && Date) === "function" ? _41 : Object)
], MarketingSegment.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_42 = typeof Date !== "undefined" && Date) === "function" ? _42 : Object)
], MarketingSegment.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSegment.prototype, "deletedAt", void 0);
MarketingSegment = __decorate([
    Entity({ tableName: 'marketing_segments' }),
    Index({
        name: 'marketing_segments_slug_uniq',
        expression: 'create unique index "marketing_segments_slug_uniq" on "marketing_segments" ("tenant_id", "organization_id", "slug") where deleted_at is null',
    }),
    Index({ name: 'mkt_segments_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
], MarketingSegment);
export { MarketingSegment };
/**
 * How big a segment was, on a day.
 *
 * A segment's definition is fixed and its membership is not, so "how many people are in it" is only ever an
 * answer about a moment. One row per segment per day is enough to see a trend — the question this answers is
 * "is the lapsed-customer segment growing", and that is not a question with an hourly answer.
 */
let MarketingSegmentSnapshot = class MarketingSegmentSnapshot {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSegmentSnapshot.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSegmentSnapshot.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSegmentSnapshot.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'segment_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSegmentSnapshot.prototype, "segmentId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingSegmentSnapshot.prototype, "day", void 0);
__decorate([
    Property({ type: 'int' }),
    __metadata("design:type", Number)
], MarketingSegmentSnapshot.prototype, "size", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingSegmentSnapshot.prototype, "qualifier", void 0);
__decorate([
    Property({ name: 'taken_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_44 = typeof Date !== "undefined" && Date) === "function" ? _44 : Object)
], MarketingSegmentSnapshot.prototype, "takenAt", void 0);
MarketingSegmentSnapshot = __decorate([
    Entity({ tableName: 'marketing_segment_snapshots' }),
    Unique({ name: 'marketing_segment_snapshot_day_uniq', properties: ['tenantId', 'organizationId', 'segmentId', 'day'] }),
    Index({ name: 'mkt_segment_snapshots_idx', properties: ['tenantId', 'organizationId', 'segmentId', 'day'] })
], MarketingSegmentSnapshot);
export { MarketingSegmentSnapshot };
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
let MarketingProductWatch = class MarketingProductWatch {
    constructor() {
        /** `price_drop` keeps the v0.4 watch; `back_in_stock` waits for availability rather than a cheaper price. */
        this.watchKind = 'price_drop';
        this.batchStatus = 'pending';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingProductWatch.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingProductWatch.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingProductWatch.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingProductWatch.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingProductWatch.prototype, "sku", void 0);
__decorate([
    Property({ name: 'watch_kind', type: 'text', default: 'price_drop' }),
    __metadata("design:type", String)
], MarketingProductWatch.prototype, "watchKind", void 0);
__decorate([
    Property({ name: 'warehouse_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingProductWatch.prototype, "warehouseId", void 0);
__decorate([
    Property({ name: 'catalog_product_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingProductWatch.prototype, "catalogProductId", void 0);
__decorate([
    Property({ name: 'catalog_variant_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingProductWatch.prototype, "catalogVariantId", void 0);
__decorate([
    Property({ name: 'batch_status', type: 'text', default: 'pending' }),
    __metadata("design:type", String)
], MarketingProductWatch.prototype, "batchStatus", void 0);
__decorate([
    Property({ name: 'currency_code', type: 'text' }),
    __metadata("design:type", String)
], MarketingProductWatch.prototype, "currencyCode", void 0);
__decorate([
    Property({ name: 'watched_price_gross', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingProductWatch.prototype, "watchedPriceGross", void 0);
__decorate([
    Property({ name: 'notified_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingProductWatch.prototype, "notifiedAt", void 0);
__decorate([
    Property({ name: 'last_scanned_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingProductWatch.prototype, "lastScannedAt", void 0);
__decorate([
    Property({ name: 'notified_count', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingProductWatch.prototype, "notifiedCount", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_47 = typeof Date !== "undefined" && Date) === "function" ? _47 : Object)
], MarketingProductWatch.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_48 = typeof Date !== "undefined" && Date) === "function" ? _48 : Object)
], MarketingProductWatch.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingProductWatch.prototype, "deletedAt", void 0);
MarketingProductWatch = __decorate([
    Entity({ tableName: 'marketing_product_watches' }),
    Index({
        name: 'marketing_product_watch_uniq',
        expression: 'create unique index "marketing_product_watch_uniq" on "marketing_product_watches" ("tenant_id", "organization_id", "subject_entity_id", "sku", "watch_kind") where deleted_at is null',
    }),
    Index({ name: 'mkt_product_watches_sku_idx', properties: ['tenantId', 'organizationId', 'sku'] }),
    Index({ name: 'mkt_watch_rotation_idx', properties: ['tenantId', 'organizationId', 'lastScannedAt'] }),
    Index({ name: 'mkt_product_watches_kind_idx', properties: ['tenantId', 'organizationId', 'watchKind', 'batchStatus'] })
], MarketingProductWatch);
export { MarketingProductWatch };
/**
 * What the recipient asked for themselves.
 *
 * Separate from consent, which is permission, and from the campaign's send policy, which is the shop being
 * careful. This is a person saying "less often" or "not until March" — the middle ground whose absence is why
 * people unsubscribe instead.
 */
let MarketingContactPreference = class MarketingContactPreference {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingContactPreference.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingContactPreference.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingContactPreference.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingContactPreference.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'max_per_week', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingContactPreference.prototype, "maxPerWeek", void 0);
__decorate([
    Property({ name: 'paused_until', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingContactPreference.prototype, "pausedUntil", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingContactPreference.prototype, "locale", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingContactPreference.prototype, "source", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_51 = typeof Date !== "undefined" && Date) === "function" ? _51 : Object)
], MarketingContactPreference.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_52 = typeof Date !== "undefined" && Date) === "function" ? _52 : Object)
], MarketingContactPreference.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'consent_portal', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingContactPreference.prototype, "consentPortal", void 0);
__decorate([
    Property({ name: 'snoozed_until', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingContactPreference.prototype, "snoozedUntil", void 0);
__decorate([
    Property({ name: 'preferred_locale', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingContactPreference.prototype, "preferredLocale", void 0);
__decorate([
    Property({ name: 'subscribed_topic_list_ids', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingContactPreference.prototype, "subscribedTopicListIds", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingContactPreference.prototype, "salesChannelId", void 0);
MarketingContactPreference = __decorate([
    Entity({ tableName: 'marketing_contact_preferences' }),
    Unique({ name: 'marketing_contact_preference_uniq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
], MarketingContactPreference);
export { MarketingContactPreference };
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
let MarketingValueBoundaries = class MarketingValueBoundaries {
    constructor() {
        /** How many buyers they were computed over. Below `MINIMUM_BUYERS_FOR_RFM` nothing is scored at all. */
        this.buyerCount = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingValueBoundaries.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingValueBoundaries.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingValueBoundaries.prototype, "tenantId", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_54 = typeof Record !== "undefined" && Record) === "function" ? _54 : Object)
], MarketingValueBoundaries.prototype, "boundaries", void 0);
__decorate([
    Property({ name: 'buyer_count', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingValueBoundaries.prototype, "buyerCount", void 0);
__decorate([
    Property({ name: 'computed_at', type: Date, defaultRaw: 'now()' }),
    __metadata("design:type", typeof (_55 = typeof Date !== "undefined" && Date) === "function" ? _55 : Object)
], MarketingValueBoundaries.prototype, "computedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_56 = typeof Date !== "undefined" && Date) === "function" ? _56 : Object)
], MarketingValueBoundaries.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_57 = typeof Date !== "undefined" && Date) === "function" ? _57 : Object)
], MarketingValueBoundaries.prototype, "updatedAt", void 0);
MarketingValueBoundaries = __decorate([
    Entity({ tableName: 'marketing_value_boundaries' }),
    Unique({ name: 'mkt_value_boundaries_scope_uq', properties: ['tenantId', 'organizationId'] })
], MarketingValueBoundaries);
export { MarketingValueBoundaries };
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
let MarketingScoreRule = class MarketingScoreRule {
    constructor() {
        this.isEnabled = true;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingScoreRule.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingScoreRule.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingScoreRule.prototype, "tenantId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingScoreRule.prototype, "name", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingScoreRule.prototype, "description", void 0);
__decorate([
    Property({ type: 'json', nullable: true }),
    __metadata("design:type", Object)
], MarketingScoreRule.prototype, "expression", void 0);
__decorate([
    Property({ type: 'integer' }),
    __metadata("design:type", Number)
], MarketingScoreRule.prototype, "points", void 0);
__decorate([
    Property({ name: 'is_enabled', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingScoreRule.prototype, "isEnabled", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_59 = typeof Date !== "undefined" && Date) === "function" ? _59 : Object)
], MarketingScoreRule.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_60 = typeof Date !== "undefined" && Date) === "function" ? _60 : Object)
], MarketingScoreRule.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingScoreRule.prototype, "deletedAt", void 0);
MarketingScoreRule = __decorate([
    Entity({ tableName: 'marketing_score_rules' }),
    Index({ name: 'mkt_score_rules_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
], MarketingScoreRule);
export { MarketingScoreRule };
/**
 * That a person's marketing data was erased, and when.
 *
 * Erasure unlinks every row rather than deleting it, so without this nothing records that it happened — and a
 * process that derives data from the customer record, like score rules, would quietly start building a profile
 * again for somebody who asked to be forgotten. Kept for the reason the consent record is kept: forgetting the
 * request is how it gets undone. It holds the id and a date, nothing else, and once the platform deletes the
 * customer row the id points at nobody.
 */
let MarketingSubjectErasure = class MarketingSubjectErasure {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSubjectErasure.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSubjectErasure.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSubjectErasure.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSubjectErasure.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'erased_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_62 = typeof Date !== "undefined" && Date) === "function" ? _62 : Object)
], MarketingSubjectErasure.prototype, "erasedAt", void 0);
MarketingSubjectErasure = __decorate([
    Entity({ tableName: 'marketing_subject_erasures' }),
    Unique({ name: 'marketing_subject_erasures_subject_uniq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
], MarketingSubjectErasure);
export { MarketingSubjectErasure };
/**
 * Blind index from a normalised email HMAC to the customer it belongs to.
 *
 * The platform helper that looks an address up decrypts at most 500 people. This table is the
 * module's own answer: the address is never stored, only a keyed HMAC, and erasure unlinks the
 * subject rather than deleting the row.
 */
let MarketingEmailIndex = class MarketingEmailIndex {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingEmailIndex.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEmailIndex.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEmailIndex.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'email_hmac', type: 'text' }),
    __metadata("design:type", String)
], MarketingEmailIndex.prototype, "emailHmac", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingEmailIndex.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_63 = typeof Date !== "undefined" && Date) === "function" ? _63 : Object)
], MarketingEmailIndex.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_64 = typeof Date !== "undefined" && Date) === "function" ? _64 : Object)
], MarketingEmailIndex.prototype, "updatedAt", void 0);
MarketingEmailIndex = __decorate([
    Entity({ tableName: 'marketing_email_index' }),
    Unique({
        name: 'marketing_email_index_subject_uq',
        properties: ['tenantId', 'organizationId', 'emailHmac', 'subjectEntityId'],
    }),
    Index({ name: 'marketing_email_index_hmac_idx', properties: ['tenantId', 'organizationId', 'emailHmac'] })
], MarketingEmailIndex);
export { MarketingEmailIndex };
/** One brand kit per tenant and organization. The compiler reads it when a block does not override it. */
let MarketingBrandKit = class MarketingBrandKit {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingBrandKit.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingBrandKit.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingBrandKit.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_65 = typeof Record !== "undefined" && Record) === "function" ? _65 : Object)
], MarketingBrandKit.prototype, "kit", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingBrandKit.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_66 = typeof Date !== "undefined" && Date) === "function" ? _66 : Object)
], MarketingBrandKit.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_67 = typeof Date !== "undefined" && Date) === "function" ? _67 : Object)
], MarketingBrandKit.prototype, "updatedAt", void 0);
MarketingBrandKit = __decorate([
    Entity({ tableName: 'marketing_brand_kits' }),
    Index({
        name: 'marketing_brand_kits_scope_null_uq',
        expression: 'create unique index "marketing_brand_kits_scope_null_uq" on "marketing_brand_kits" ("tenant_id", "organization_id") where sales_channel_id is null',
    }),
    Index({
        name: 'marketing_brand_kits_scope_channel_uq',
        expression: 'create unique index "marketing_brand_kits_scope_channel_uq" on "marketing_brand_kits" ("tenant_id", "organization_id", "sales_channel_id") where sales_channel_id is not null',
    })
], MarketingBrandKit);
export { MarketingBrandKit };
/**
 * A run parked on `wait_for_event`.
 *
 * Indexed by the event and the subject so an incoming event wakes the run in one lookup instead of
 * scanning every parked journey. The resume worker fires the timeout branch when `timeout_at` passes
 * and the row is still `waiting`.
 */
let MarketingRunWait = class MarketingRunWait {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingRunWait.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingRunWait.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingRunWait.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingRunWait.prototype, "runId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingRunWait.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingRunWait.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'event_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingRunWait.prototype, "eventId", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingRunWait.prototype, "stepId", void 0);
__decorate([
    Property({ name: 'timeout_at', type: Date }),
    __metadata("design:type", typeof (_68 = typeof Date !== "undefined" && Date) === "function" ? _68 : Object)
], MarketingRunWait.prototype, "timeoutAt", void 0);
__decorate([
    Property({ type: 'text', default: 'waiting' }),
    __metadata("design:type", String)
], MarketingRunWait.prototype, "status", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_69 = typeof Date !== "undefined" && Date) === "function" ? _69 : Object)
], MarketingRunWait.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_70 = typeof Date !== "undefined" && Date) === "function" ? _70 : Object)
], MarketingRunWait.prototype, "updatedAt", void 0);
MarketingRunWait = __decorate([
    Entity({ tableName: 'marketing_run_waits' }),
    Unique({ name: 'marketing_run_waits_step_uq', properties: ['tenantId', 'organizationId', 'runId', 'stepId'] }),
    Index({ name: 'marketing_run_waits_event_idx', properties: ['tenantId', 'organizationId', 'eventId', 'subjectEntityId', 'status'] }),
    Index({ name: 'marketing_run_waits_run_idx', properties: ['tenantId', 'organizationId', 'runId', 'status'] }),
    Index({ name: 'marketing_run_waits_timeout_idx', properties: ['status', 'timeoutAt'] })
], MarketingRunWait);
export { MarketingRunWait };
/**
 * A saved email document.
 *
 * Starter templates live in code (`lib/email/starter-templates.ts`). A row here is one a tenant
 * saved, including a copy of a starter. `key` is null for a freeform template and set when it was
 * saved from a starter, and it is not editable after create.
 */
let MarketingEmailTemplate = class MarketingEmailTemplate {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingEmailTemplate.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEmailTemplate.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEmailTemplate.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingEmailTemplate.prototype, "name", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEmailTemplate.prototype, "key", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_71 = typeof Record !== "undefined" && Record) === "function" ? _71 : Object)
], MarketingEmailTemplate.prototype, "document", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEmailTemplate.prototype, "origin", void 0);
__decorate([
    Property({ name: 'reviewed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingEmailTemplate.prototype, "reviewedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_73 = typeof Date !== "undefined" && Date) === "function" ? _73 : Object)
], MarketingEmailTemplate.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_74 = typeof Date !== "undefined" && Date) === "function" ? _74 : Object)
], MarketingEmailTemplate.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingEmailTemplate.prototype, "deletedAt", void 0);
MarketingEmailTemplate = __decorate([
    Entity({ tableName: 'marketing_email_templates' }),
    Index({ name: 'marketing_email_templates_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
], MarketingEmailTemplate);
export { MarketingEmailTemplate };
let MarketingStaticList = class MarketingStaticList {
    constructor() {
        this.source = 'manual';
        this.memberCount = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingStaticList.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaticList.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaticList.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingStaticList.prototype, "name", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingStaticList.prototype, "description", void 0);
__decorate([
    Property({ type: 'text', default: 'manual' }),
    __metadata("design:type", String)
], MarketingStaticList.prototype, "source", void 0);
__decorate([
    Property({ name: 'member_count', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], MarketingStaticList.prototype, "memberCount", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingStaticList.prototype, "origin", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_76 = typeof Date !== "undefined" && Date) === "function" ? _76 : Object)
], MarketingStaticList.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_77 = typeof Date !== "undefined" && Date) === "function" ? _77 : Object)
], MarketingStaticList.prototype, "updatedAt", void 0);
__decorate([
    Property({ name: 'deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingStaticList.prototype, "deletedAt", void 0);
MarketingStaticList = __decorate([
    Entity({ tableName: 'marketing_static_lists' }),
    Index({ name: 'marketing_static_lists_scope_idx', properties: ['tenantId', 'organizationId', 'deletedAt'] })
], MarketingStaticList);
export { MarketingStaticList };
let MarketingStaticListMember = class MarketingStaticListMember {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingStaticListMember.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaticListMember.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaticListMember.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'list_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaticListMember.prototype, "listId", void 0);
__decorate([
    Property({ name: 'contact_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingStaticListMember.prototype, "contactId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingStaticListMember.prototype, "email", void 0);
__decorate([
    Property({ name: 'normalized_email_hash', type: 'text' }),
    __metadata("design:type", String)
], MarketingStaticListMember.prototype, "normalizedEmailHash", void 0);
__decorate([
    Property({ name: 'consent_status', type: 'text' }),
    __metadata("design:type", String)
], MarketingStaticListMember.prototype, "consentStatus", void 0);
__decorate([
    Property({ name: 'consent_source', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingStaticListMember.prototype, "consentSource", void 0);
__decorate([
    Property({ name: 'added_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_79 = typeof Date !== "undefined" && Date) === "function" ? _79 : Object)
], MarketingStaticListMember.prototype, "addedAt", void 0);
MarketingStaticListMember = __decorate([
    Entity({ tableName: 'marketing_static_list_members' }),
    Unique({ name: 'marketing_static_list_members_email_uq', properties: ['tenantId', 'organizationId', 'listId', 'normalizedEmailHash'] }),
    Index({ name: 'marketing_static_list_members_list_idx', properties: ['tenantId', 'organizationId', 'listId'] })
], MarketingStaticListMember);
export { MarketingStaticListMember };
let MarketingForm = class MarketingForm {
    constructor() {
        this.fields = [];
        this.doubleOptInEnabled = true;
        this.status = 'draft';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingForm.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingForm.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingForm.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingForm.prototype, "slug", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingForm.prototype, "title", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "description", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", Array)
], MarketingForm.prototype, "fields", void 0);
__decorate([
    Property({ name: 'consent_text', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "consentText", void 0);
__decorate([
    Property({ name: 'double_opt_in_enabled', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingForm.prototype, "doubleOptInEnabled", void 0);
__decorate([
    Property({ name: 'confirmation_email_subject', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "confirmationEmailSubject", void 0);
__decorate([
    Property({ name: 'confirmation_email_document', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "confirmationEmailDocument", void 0);
__decorate([
    Property({ name: 'thank_you_message', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "thankYouMessage", void 0);
__decorate([
    Property({ name: 'redirect_url', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "redirectUrl", void 0);
__decorate([
    Property({ name: 'static_list_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "staticListId", void 0);
__decorate([
    Property({ name: 'trigger_journey_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "triggerJourneyId", void 0);
__decorate([
    Property({ type: 'text', default: 'draft' }),
    __metadata("design:type", String)
], MarketingForm.prototype, "status", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "origin", void 0);
__decorate([
    Property({ name: 'reviewed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "reviewedAt", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingForm.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_82 = typeof Date !== "undefined" && Date) === "function" ? _82 : Object)
], MarketingForm.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_83 = typeof Date !== "undefined" && Date) === "function" ? _83 : Object)
], MarketingForm.prototype, "updatedAt", void 0);
MarketingForm = __decorate([
    Entity({ tableName: 'marketing_forms' }),
    Unique({ name: 'marketing_forms_slug_uq', properties: ['tenantId', 'organizationId', 'slug'] }),
    Index({ name: 'marketing_forms_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
], MarketingForm);
export { MarketingForm };
let MarketingFormSubmission = class MarketingFormSubmission {
    constructor() {
        this.payload = {};
        this.status = 'pending_doi';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingFormSubmission.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingFormSubmission.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingFormSubmission.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'form_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingFormSubmission.prototype, "formId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingFormSubmission.prototype, "email", void 0);
__decorate([
    Property({ name: 'normalized_email_hash', type: 'text' }),
    __metadata("design:type", String)
], MarketingFormSubmission.prototype, "normalizedEmailHash", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_84 = typeof Record !== "undefined" && Record) === "function" ? _84 : Object)
], MarketingFormSubmission.prototype, "payload", void 0);
__decorate([
    Property({ type: 'text', default: 'pending_doi' }),
    __metadata("design:type", String)
], MarketingFormSubmission.prototype, "status", void 0);
__decorate([
    Property({ name: 'contact_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingFormSubmission.prototype, "contactId", void 0);
__decorate([
    Property({ name: 'ip_hash', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingFormSubmission.prototype, "ipHash", void 0);
__decorate([
    Property({ name: 'user_agent', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingFormSubmission.prototype, "userAgent", void 0);
__decorate([
    Property({ name: 'submitted_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_85 = typeof Date !== "undefined" && Date) === "function" ? _85 : Object)
], MarketingFormSubmission.prototype, "submittedAt", void 0);
__decorate([
    Property({ name: 'confirmed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingFormSubmission.prototype, "confirmedAt", void 0);
MarketingFormSubmission = __decorate([
    Entity({ tableName: 'marketing_form_submissions' }),
    Index({ name: 'marketing_form_submissions_form_idx', properties: ['tenantId', 'organizationId', 'formId'] })
], MarketingFormSubmission);
export { MarketingFormSubmission };
let MarketingDoiToken = class MarketingDoiToken {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingDoiToken.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDoiToken.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDoiToken.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'submission_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDoiToken.prototype, "submissionId", void 0);
__decorate([
    Property({ name: 'token_hash', type: 'text' }),
    __metadata("design:type", String)
], MarketingDoiToken.prototype, "tokenHash", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingDoiToken.prototype, "email", void 0);
__decorate([
    Property({ name: 'expires_at', type: Date }),
    __metadata("design:type", typeof (_87 = typeof Date !== "undefined" && Date) === "function" ? _87 : Object)
], MarketingDoiToken.prototype, "expiresAt", void 0);
__decorate([
    Property({ name: 'consumed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingDoiToken.prototype, "consumedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_89 = typeof Date !== "undefined" && Date) === "function" ? _89 : Object)
], MarketingDoiToken.prototype, "createdAt", void 0);
MarketingDoiToken = __decorate([
    Entity({ tableName: 'marketing_doi_tokens' }),
    Index({ name: 'marketing_doi_tokens_hash_idx', properties: ['tokenHash'] })
], MarketingDoiToken);
export { MarketingDoiToken };
let MarketingEmailSuppression = class MarketingEmailSuppression {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingEmailSuppression.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEmailSuppression.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEmailSuppression.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'email_hash', type: 'text' }),
    __metadata("design:type", String)
], MarketingEmailSuppression.prototype, "emailHash", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingEmailSuppression.prototype, "reason", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingEmailSuppression.prototype, "source", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_90 = typeof Date !== "undefined" && Date) === "function" ? _90 : Object)
], MarketingEmailSuppression.prototype, "createdAt", void 0);
MarketingEmailSuppression = __decorate([
    Entity({ tableName: 'marketing_email_suppressions' }),
    Unique({ name: 'marketing_email_suppressions_hash_uq', properties: ['tenantId', 'organizationId', 'emailHash'] })
], MarketingEmailSuppression);
export { MarketingEmailSuppression };
let MarketingEspEvent = class MarketingEspEvent {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingEspEvent.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEspEvent.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEspEvent.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingEspEvent.prototype, "provider", void 0);
__decorate([
    Property({ name: 'event_key', type: 'text' }),
    __metadata("design:type", String)
], MarketingEspEvent.prototype, "eventKey", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingEspEvent.prototype, "kind", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_91 = typeof Date !== "undefined" && Date) === "function" ? _91 : Object)
], MarketingEspEvent.prototype, "createdAt", void 0);
MarketingEspEvent = __decorate([
    Entity({ tableName: 'marketing_esp_events' }),
    Unique({ name: 'marketing_esp_events_key_uq', properties: ['tenantId', 'organizationId', 'provider', 'eventKey'] })
], MarketingEspEvent);
export { MarketingEspEvent };
let MarketingRfmSnapshot = class MarketingRfmSnapshot {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingRfmSnapshot.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingRfmSnapshot.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingRfmSnapshot.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingRfmSnapshot.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'previous_group', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingRfmSnapshot.prototype, "previousGroup", void 0);
__decorate([
    Property({ name: 'current_group', type: 'text' }),
    __metadata("design:type", String)
], MarketingRfmSnapshot.prototype, "currentGroup", void 0);
__decorate([
    Property({ name: 'changed_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_92 = typeof Date !== "undefined" && Date) === "function" ? _92 : Object)
], MarketingRfmSnapshot.prototype, "changedAt", void 0);
MarketingRfmSnapshot = __decorate([
    Entity({ tableName: 'marketing_rfm_snapshots' }),
    Unique({ name: 'marketing_rfm_snapshots_subject_uq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] }),
    Index({ name: 'marketing_rfm_snapshots_changed_idx', properties: ['tenantId', 'organizationId', 'changedAt'] })
], MarketingRfmSnapshot);
export { MarketingRfmSnapshot };
let MarketingSalesReplyPause = class MarketingSalesReplyPause {
    constructor() {
        this.reaction = 'pause';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSalesReplyPause.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSalesReplyPause.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSalesReplyPause.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSalesReplyPause.prototype, "runId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSalesReplyPause.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSalesReplyPause.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'conversation_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingSalesReplyPause.prototype, "conversationId", void 0);
__decorate([
    Property({ name: 'message_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingSalesReplyPause.prototype, "messageId", void 0);
__decorate([
    Property({ name: 'channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingSalesReplyPause.prototype, "channelId", void 0);
__decorate([
    Property({ name: 'channel_type', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSalesReplyPause.prototype, "channelType", void 0);
__decorate([
    Property({ name: 'message_url', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSalesReplyPause.prototype, "messageUrl", void 0);
__decorate([
    Property({ name: 'paused_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_93 = typeof Date !== "undefined" && Date) === "function" ? _93 : Object)
], MarketingSalesReplyPause.prototype, "pausedAt", void 0);
__decorate([
    Property({ name: 'resume_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSalesReplyPause.prototype, "resumeAt", void 0);
__decorate([
    Property({ type: 'text', default: 'pause' }),
    __metadata("design:type", String)
], MarketingSalesReplyPause.prototype, "reaction", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSalesReplyPause.prototype, "explain", void 0);
__decorate([
    Property({ name: 'resumed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSalesReplyPause.prototype, "resumedAt", void 0);
MarketingSalesReplyPause = __decorate([
    Entity({ tableName: 'marketing_sales_reply_pauses' }),
    Index({ name: 'marketing_sales_reply_pauses_run_idx', properties: ['tenantId', 'organizationId', 'runId'] }),
    Index({ name: 'marketing_sales_reply_pauses_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'pausedAt'] })
], MarketingSalesReplyPause);
export { MarketingSalesReplyPause };
let MarketingIssuedCoupon = class MarketingIssuedCoupon {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingIssuedCoupon.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingIssuedCoupon.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingIssuedCoupon.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingIssuedCoupon.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingIssuedCoupon.prototype, "runId", void 0);
__decorate([
    Property({ name: 'contact_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingIssuedCoupon.prototype, "contactId", void 0);
__decorate([
    Property({ name: 'promotion_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingIssuedCoupon.prototype, "promotionId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingIssuedCoupon.prototype, "code", void 0);
__decorate([
    Property({ name: 'expires_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingIssuedCoupon.prototype, "expiresAt", void 0);
__decorate([
    Property({ name: 'redeemed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingIssuedCoupon.prototype, "redeemedAt", void 0);
__decorate([
    Property({ name: 'order_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingIssuedCoupon.prototype, "orderId", void 0);
__decorate([
    Property({ name: 'discount_amount', type: 'numeric', nullable: true }),
    __metadata("design:type", Object)
], MarketingIssuedCoupon.prototype, "discountAmount", void 0);
__decorate([
    Property({ name: 'currency_code', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingIssuedCoupon.prototype, "currencyCode", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_98 = typeof Date !== "undefined" && Date) === "function" ? _98 : Object)
], MarketingIssuedCoupon.prototype, "createdAt", void 0);
MarketingIssuedCoupon = __decorate([
    Entity({ tableName: 'marketing_issued_coupons' }),
    Index({ name: 'marketing_issued_coupons_contact_idx', properties: ['tenantId', 'organizationId', 'contactId', 'campaignId'] }),
    Unique({ name: 'marketing_issued_coupons_code_uq', properties: ['tenantId', 'organizationId', 'code'] })
], MarketingIssuedCoupon);
export { MarketingIssuedCoupon };
let MarketingPortalMessage = class MarketingPortalMessage {
    constructor() {
        this.isServiceNotice = false;
        this.impressions = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingPortalMessage.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPortalMessage.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPortalMessage.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'customer_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPortalMessage.prototype, "customerId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "runId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingPortalMessage.prototype, "placement", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingPortalMessage.prototype, "variant", void 0);
__decorate([
    Property({ name: 'format', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "format", void 0);
__decorate([
    Property({ name: 'portal_slot', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "portalSlot", void 0);
__decorate([
    Property({ name: 'segment_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "segmentId", void 0);
__decorate([
    Property({ name: 'frequency_session', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "frequencySession", void 0);
__decorate([
    Property({ name: 'frequency_day', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "frequencyDay", void 0);
__decorate([
    Property({ name: 'frequency_week', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "frequencyWeek", void 0);
__decorate([
    Property({ name: 'hide_after_cta', type: 'boolean', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "hideAfterCta", void 0);
__decorate([
    Property({ name: 'starts_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "startsAt", void 0);
__decorate([
    Property({ name: 'style_variant', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "styleVariant", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingPortalMessage.prototype, "title", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingPortalMessage.prototype, "body", void 0);
__decorate([
    Property({ name: 'cta_label', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "ctaLabel", void 0);
__decorate([
    Property({ name: 'cta_url', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "ctaUrl", void 0);
__decorate([
    Property({ name: 'coupon_code', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "couponCode", void 0);
__decorate([
    Property({ type: 'int', default: 2 }),
    __metadata("design:type", Number)
], MarketingPortalMessage.prototype, "priority", void 0);
__decorate([
    Property({ name: 'is_service_notice', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingPortalMessage.prototype, "isServiceNotice", void 0);
__decorate([
    Property({ name: 'expires_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "expiresAt", void 0);
__decorate([
    Property({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingPortalMessage.prototype, "impressions", void 0);
__decorate([
    Property({ name: 'clicked_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "clickedAt", void 0);
__decorate([
    Property({ name: 'dismissed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingPortalMessage.prototype, "dismissedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_103 = typeof Date !== "undefined" && Date) === "function" ? _103 : Object)
], MarketingPortalMessage.prototype, "createdAt", void 0);
MarketingPortalMessage = __decorate([
    Entity({ tableName: 'marketing_portal_messages' }),
    Index({ name: 'marketing_portal_messages_customer_idx', properties: ['tenantId', 'organizationId', 'customerId', 'placement'] })
], MarketingPortalMessage);
export { MarketingPortalMessage };
let MarketingStaffPushThrottle = class MarketingStaffPushThrottle {
    constructor() {
        this.count = 1;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingStaffPushThrottle.prototype, "id", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaffPushThrottle.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaffPushThrottle.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'user_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaffPushThrottle.prototype, "userId", void 0);
__decorate([
    Property({ name: 'contact_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingStaffPushThrottle.prototype, "contactId", void 0);
__decorate([
    Property({ type: 'int', default: 1 }),
    __metadata("design:type", Number)
], MarketingStaffPushThrottle.prototype, "count", void 0);
__decorate([
    Property({ name: 'sent_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_104 = typeof Date !== "undefined" && Date) === "function" ? _104 : Object)
], MarketingStaffPushThrottle.prototype, "sentAt", void 0);
MarketingStaffPushThrottle = __decorate([
    Entity({ tableName: 'marketing_staff_push_throttles' }),
    Unique({ name: 'marketing_staff_push_throttle_uq', properties: ['tenantId', 'organizationId', 'userId', 'contactId'] })
], MarketingStaffPushThrottle);
export { MarketingStaffPushThrottle };
let MarketingHoldoutGroup = class MarketingHoldoutGroup {
    constructor() {
        this.status = 'draft';
        this.autoEnd = true;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingHoldoutGroup.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingHoldoutGroup.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingHoldoutGroup.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingHoldoutGroup.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingHoldoutGroup.prototype, "scope", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingHoldoutGroup.prototype, "campaignId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingHoldoutGroup.prototype, "name", void 0);
__decorate([
    Property({ name: 'holdout_percent', type: 'int' }),
    __metadata("design:type", Number)
], MarketingHoldoutGroup.prototype, "holdoutPercent", void 0);
__decorate([
    Property({ type: 'text', default: 'draft' }),
    __metadata("design:type", String)
], MarketingHoldoutGroup.prototype, "status", void 0);
__decorate([
    Property({ name: 'starts_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingHoldoutGroup.prototype, "startsAt", void 0);
__decorate([
    Property({ name: 'ends_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingHoldoutGroup.prototype, "endsAt", void 0);
__decorate([
    Property({ name: 'auto_end', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingHoldoutGroup.prototype, "autoEnd", void 0);
__decorate([
    Property({ name: 'created_by', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingHoldoutGroup.prototype, "createdBy", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_107 = typeof Date !== "undefined" && Date) === "function" ? _107 : Object)
], MarketingHoldoutGroup.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_108 = typeof Date !== "undefined" && Date) === "function" ? _108 : Object)
], MarketingHoldoutGroup.prototype, "updatedAt", void 0);
MarketingHoldoutGroup = __decorate([
    Entity({ tableName: 'marketing_holdout_groups' }),
    Index({ name: 'marketing_holdout_groups_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
], MarketingHoldoutGroup);
export { MarketingHoldoutGroup };
let MarketingHoldoutAssignment = class MarketingHoldoutAssignment {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingHoldoutAssignment.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingHoldoutAssignment.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingHoldoutAssignment.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'holdout_group_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingHoldoutAssignment.prototype, "holdoutGroupId", void 0);
__decorate([
    Property({ name: 'subject_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingHoldoutAssignment.prototype, "subjectId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingHoldoutAssignment.prototype, "bucket", void 0);
__decorate([
    Property({ name: 'assigned_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_109 = typeof Date !== "undefined" && Date) === "function" ? _109 : Object)
], MarketingHoldoutAssignment.prototype, "assignedAt", void 0);
MarketingHoldoutAssignment = __decorate([
    Entity({ tableName: 'marketing_holdout_assignments' }),
    Unique({ name: 'marketing_holdout_assignments_uq', properties: ['tenantId', 'organizationId', 'holdoutGroupId', 'subjectId'] }),
    Index({ name: 'marketing_holdout_assignments_subject_idx', properties: ['tenantId', 'organizationId', 'subjectId'] })
], MarketingHoldoutAssignment);
export { MarketingHoldoutAssignment };
let MarketingCampaignApproval = class MarketingCampaignApproval {
    constructor() {
        this.status = 'draft';
        this.guardrailsSnapshotJson = {};
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingCampaignApproval.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignApproval.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignApproval.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'resource_type', type: 'text' }),
    __metadata("design:type", String)
], MarketingCampaignApproval.prototype, "resourceType", void 0);
__decorate([
    Property({ name: 'resource_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCampaignApproval.prototype, "resourceId", void 0);
__decorate([
    Property({ name: 'revision_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingCampaignApproval.prototype, "revisionId", void 0);
__decorate([
    Property({ type: 'text', default: 'draft' }),
    __metadata("design:type", String)
], MarketingCampaignApproval.prototype, "status", void 0);
__decorate([
    Property({ name: 'submitted_by', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignApproval.prototype, "submittedBy", void 0);
__decorate([
    Property({ name: 'submitted_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_110 = typeof Date !== "undefined" && Date) === "function" ? _110 : Object)
], MarketingCampaignApproval.prototype, "submittedAt", void 0);
__decorate([
    Property({ name: 'reviewed_by', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignApproval.prototype, "reviewedBy", void 0);
__decorate([
    Property({ name: 'reviewed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignApproval.prototype, "reviewedAt", void 0);
__decorate([
    Property({ name: 'guardrails_snapshot_json', type: 'jsonb' }),
    __metadata("design:type", typeof (_112 = typeof Record !== "undefined" && Record) === "function" ? _112 : Object)
], MarketingCampaignApproval.prototype, "guardrailsSnapshotJson", void 0);
__decorate([
    Property({ name: 'workflow_task_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCampaignApproval.prototype, "workflowTaskId", void 0);
MarketingCampaignApproval = __decorate([
    Entity({ tableName: 'marketing_campaign_approvals' }),
    Index({ name: 'marketing_campaign_approvals_queue_idx', properties: ['tenantId', 'organizationId', 'status'] }),
    Index({ name: 'marketing_campaign_approvals_resource_idx', properties: ['tenantId', 'organizationId', 'resourceType', 'resourceId'] })
], MarketingCampaignApproval);
export { MarketingCampaignApproval };
let MarketingApprovalComment = class MarketingApprovalComment {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingApprovalComment.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingApprovalComment.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingApprovalComment.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'approval_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingApprovalComment.prototype, "approvalId", void 0);
__decorate([
    Property({ name: 'author_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingApprovalComment.prototype, "authorId", void 0);
__decorate([
    Property({ name: 'target_step_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingApprovalComment.prototype, "targetStepId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingApprovalComment.prototype, "body", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_113 = typeof Date !== "undefined" && Date) === "function" ? _113 : Object)
], MarketingApprovalComment.prototype, "createdAt", void 0);
MarketingApprovalComment = __decorate([
    Entity({ tableName: 'marketing_approval_comments' }),
    Index({ name: 'marketing_approval_comments_approval_idx', properties: ['approvalId', 'createdAt'] })
], MarketingApprovalComment);
export { MarketingApprovalComment };
let MarketingPredictiveDailySnapshot = class MarketingPredictiveDailySnapshot {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingPredictiveDailySnapshot.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPredictiveDailySnapshot.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPredictiveDailySnapshot.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingPredictiveDailySnapshot.prototype, "day", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_114 = typeof Record !== "undefined" && Record) === "function" ? _114 : Object)
], MarketingPredictiveDailySnapshot.prototype, "payload", void 0);
__decorate([
    Property({ name: 'computed_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_115 = typeof Date !== "undefined" && Date) === "function" ? _115 : Object)
], MarketingPredictiveDailySnapshot.prototype, "computedAt", void 0);
MarketingPredictiveDailySnapshot = __decorate([
    Entity({ tableName: 'marketing_predictive_daily_snapshots' }),
    Unique({ name: 'marketing_predictive_daily_snapshots_uq', properties: ['tenantId', 'organizationId', 'day'] })
], MarketingPredictiveDailySnapshot);
export { MarketingPredictiveDailySnapshot };
let MarketingQuizConfig = class MarketingQuizConfig {
    constructor() {
        this.templateKey = 'blank';
        this.presentation = 'inline';
        this.status = 'draft';
        this.captureMode = 'required';
        this.crmEntity = 'customers:person';
        this.overwritePolicy = 'fill_empty';
        this.fieldMappings = [];
        this.recommendationRules = [];
        this.displayConfig = {};
        this.couponConfig = {};
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizConfig.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'form_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizConfig.prototype, "formId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "slug", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "title", void 0);
__decorate([
    Property({ name: 'template_key', type: 'text', default: 'blank' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "templateKey", void 0);
__decorate([
    Property({ type: 'text', default: 'inline' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "presentation", void 0);
__decorate([
    Property({ type: 'text', default: 'draft' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "status", void 0);
__decorate([
    Property({ name: 'capture_mode', type: 'text', default: 'required' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "captureMode", void 0);
__decorate([
    Property({ name: 'crm_entity', type: 'text', default: 'customers:person' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "crmEntity", void 0);
__decorate([
    Property({ name: 'overwrite_policy', type: 'text', default: 'fill_empty' }),
    __metadata("design:type", String)
], MarketingQuizConfig.prototype, "overwritePolicy", void 0);
__decorate([
    Property({ name: 'field_mappings', type: 'jsonb' }),
    __metadata("design:type", typeof (_116 = typeof Array !== "undefined" && Array) === "function" ? _116 : Object)
], MarketingQuizConfig.prototype, "fieldMappings", void 0);
__decorate([
    Property({ name: 'recommendation_rules', type: 'jsonb' }),
    __metadata("design:type", typeof (_117 = typeof Array !== "undefined" && Array) === "function" ? _117 : Object)
], MarketingQuizConfig.prototype, "recommendationRules", void 0);
__decorate([
    Property({ name: 'display_config', type: 'jsonb' }),
    __metadata("design:type", typeof (_118 = typeof Record !== "undefined" && Record) === "function" ? _118 : Object)
], MarketingQuizConfig.prototype, "displayConfig", void 0);
__decorate([
    Property({ name: 'coupon_config', type: 'jsonb' }),
    __metadata("design:type", typeof (_119 = typeof Record !== "undefined" && Record) === "function" ? _119 : Object)
], MarketingQuizConfig.prototype, "couponConfig", void 0);
__decorate([
    Property({ name: 'journey_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizConfig.prototype, "journeyId", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizConfig.prototype, "origin", void 0);
__decorate([
    Property({ name: 'reviewed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizConfig.prototype, "reviewedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_121 = typeof Date !== "undefined" && Date) === "function" ? _121 : Object)
], MarketingQuizConfig.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_122 = typeof Date !== "undefined" && Date) === "function" ? _122 : Object)
], MarketingQuizConfig.prototype, "updatedAt", void 0);
MarketingQuizConfig = __decorate([
    Entity({ tableName: 'marketing_quiz_configs' }),
    Unique({ name: 'marketing_quiz_configs_slug_uq', properties: ['tenantId', 'organizationId', 'slug'] }),
    Index({ name: 'marketing_quiz_configs_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
], MarketingQuizConfig);
export { MarketingQuizConfig };
let MarketingQuizSession = class MarketingQuizSession {
    constructor() {
        this.answers = {};
        this.result = {};
        this.anonymous = true;
        this.consentRecorded = false;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingQuizSession.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingQuizSession.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingQuizSession.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'quiz_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingQuizSession.prototype, "quizId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizSession.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizSession.prototype, "email", void 0);
__decorate([
    Property({ name: 'normalized_email_hash', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizSession.prototype, "normalizedEmailHash", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_123 = typeof Record !== "undefined" && Record) === "function" ? _123 : Object)
], MarketingQuizSession.prototype, "answers", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_124 = typeof Record !== "undefined" && Record) === "function" ? _124 : Object)
], MarketingQuizSession.prototype, "result", void 0);
__decorate([
    Property({ type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingQuizSession.prototype, "anonymous", void 0);
__decorate([
    Property({ name: 'consent_recorded', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingQuizSession.prototype, "consentRecorded", void 0);
__decorate([
    Property({ name: 'completed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingQuizSession.prototype, "completedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_126 = typeof Date !== "undefined" && Date) === "function" ? _126 : Object)
], MarketingQuizSession.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_127 = typeof Date !== "undefined" && Date) === "function" ? _127 : Object)
], MarketingQuizSession.prototype, "updatedAt", void 0);
MarketingQuizSession = __decorate([
    Entity({ tableName: 'marketing_quiz_sessions' }),
    Index({ name: 'marketing_quiz_sessions_quiz_idx', properties: ['tenantId', 'organizationId', 'quizId', 'createdAt'] }),
    Index({ name: 'marketing_quiz_sessions_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
], MarketingQuizSession);
export { MarketingQuizSession };
let MarketingLoyaltyConfig = class MarketingLoyaltyConfig {
    constructor() {
        this.status = 'draft';
        this.currencyNames = {};
        this.earnRules = [];
        this.gracePeriodDays = 30;
        this.protectManualTiers = true;
        this.qualification = 'spend';
        this.qualificationWindowMonths = 12;
        this.referralConfig = {};
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingLoyaltyConfig.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyConfig.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyConfig.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyConfig.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'text', default: 'draft' }),
    __metadata("design:type", String)
], MarketingLoyaltyConfig.prototype, "status", void 0);
__decorate([
    Property({ name: 'currency_names', type: 'jsonb' }),
    __metadata("design:type", typeof (_128 = typeof Record !== "undefined" && Record) === "function" ? _128 : Object)
], MarketingLoyaltyConfig.prototype, "currencyNames", void 0);
__decorate([
    Property({ name: 'earn_rules', type: 'jsonb' }),
    __metadata("design:type", typeof (_129 = typeof Array !== "undefined" && Array) === "function" ? _129 : Object)
], MarketingLoyaltyConfig.prototype, "earnRules", void 0);
__decorate([
    Property({ name: 'expiry_months', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyConfig.prototype, "expiryMonths", void 0);
__decorate([
    Property({ name: 'remind_days_before_expiry', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyConfig.prototype, "remindDaysBeforeExpiry", void 0);
__decorate([
    Property({ name: 'grace_period_days', type: 'int', default: 30 }),
    __metadata("design:type", Number)
], MarketingLoyaltyConfig.prototype, "gracePeriodDays", void 0);
__decorate([
    Property({ name: 'protect_manual_tiers', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingLoyaltyConfig.prototype, "protectManualTiers", void 0);
__decorate([
    Property({ type: 'text', default: 'spend' }),
    __metadata("design:type", String)
], MarketingLoyaltyConfig.prototype, "qualification", void 0);
__decorate([
    Property({ name: 'qualification_window_months', type: 'int', default: 12 }),
    __metadata("design:type", Number)
], MarketingLoyaltyConfig.prototype, "qualificationWindowMonths", void 0);
__decorate([
    Property({ name: 'referral_config', type: 'jsonb' }),
    __metadata("design:type", typeof (_130 = typeof Record !== "undefined" && Record) === "function" ? _130 : Object)
], MarketingLoyaltyConfig.prototype, "referralConfig", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_131 = typeof Date !== "undefined" && Date) === "function" ? _131 : Object)
], MarketingLoyaltyConfig.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_132 = typeof Date !== "undefined" && Date) === "function" ? _132 : Object)
], MarketingLoyaltyConfig.prototype, "updatedAt", void 0);
MarketingLoyaltyConfig = __decorate([
    Entity({ tableName: 'marketing_loyalty_configs' })
], MarketingLoyaltyConfig);
export { MarketingLoyaltyConfig };
let MarketingLoyaltyTier = class MarketingLoyaltyTier {
    constructor() {
        this.threshold = '0';
        this.pointsMultiplier = '1';
        this.sortOrder = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingLoyaltyTier.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyTier.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyTier.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'config_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyTier.prototype, "configId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingLoyaltyTier.prototype, "key", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingLoyaltyTier.prototype, "name", void 0);
__decorate([
    Property({ type: 'decimal', default: 0 }),
    __metadata("design:type", String)
], MarketingLoyaltyTier.prototype, "threshold", void 0);
__decorate([
    Property({ name: 'points_multiplier', type: 'decimal', default: 1 }),
    __metadata("design:type", String)
], MarketingLoyaltyTier.prototype, "pointsMultiplier", void 0);
__decorate([
    Property({ name: 'customer_group_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyTier.prototype, "customerGroupId", void 0);
__decorate([
    Property({ name: 'sort_order', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingLoyaltyTier.prototype, "sortOrder", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_133 = typeof Date !== "undefined" && Date) === "function" ? _133 : Object)
], MarketingLoyaltyTier.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_134 = typeof Date !== "undefined" && Date) === "function" ? _134 : Object)
], MarketingLoyaltyTier.prototype, "updatedAt", void 0);
MarketingLoyaltyTier = __decorate([
    Entity({ tableName: 'marketing_loyalty_tiers' }),
    Unique({ name: 'marketing_loyalty_tiers_key_uq', properties: ['tenantId', 'organizationId', 'configId', 'key'] })
], MarketingLoyaltyTier);
export { MarketingLoyaltyTier };
let MarketingLoyaltyReward = class MarketingLoyaltyReward {
    constructor() {
        this.validityDays = 30;
        this.status = 'active';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingLoyaltyReward.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyReward.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyReward.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'config_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyReward.prototype, "configId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingLoyaltyReward.prototype, "name", void 0);
__decorate([
    Property({ name: 'points_cost', type: 'int' }),
    __metadata("design:type", Number)
], MarketingLoyaltyReward.prototype, "pointsCost", void 0);
__decorate([
    Property({ name: 'promotion_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyReward.prototype, "promotionId", void 0);
__decorate([
    Property({ name: 'validity_days', type: 'int', default: 30 }),
    __metadata("design:type", Number)
], MarketingLoyaltyReward.prototype, "validityDays", void 0);
__decorate([
    Property({ type: 'text', default: 'active' }),
    __metadata("design:type", String)
], MarketingLoyaltyReward.prototype, "status", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_135 = typeof Date !== "undefined" && Date) === "function" ? _135 : Object)
], MarketingLoyaltyReward.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_136 = typeof Date !== "undefined" && Date) === "function" ? _136 : Object)
], MarketingLoyaltyReward.prototype, "updatedAt", void 0);
MarketingLoyaltyReward = __decorate([
    Entity({ tableName: 'marketing_loyalty_rewards' }),
    Index({ name: 'marketing_loyalty_rewards_config_idx', properties: ['tenantId', 'organizationId', 'configId', 'status'] })
], MarketingLoyaltyReward);
export { MarketingLoyaltyReward };
let MarketingLoyaltyAccount = class MarketingLoyaltyAccount {
    constructor() {
        this.availablePoints = 0;
        this.pendingPoints = 0;
        this.lifetimePoints = 0;
        this.tierKey = 'bronze';
        this.tierLockedManual = false;
        this.qualifyingSpend = '0';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingLoyaltyAccount.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyAccount.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyAccount.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyAccount.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'available_points', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingLoyaltyAccount.prototype, "availablePoints", void 0);
__decorate([
    Property({ name: 'pending_points', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingLoyaltyAccount.prototype, "pendingPoints", void 0);
__decorate([
    Property({ name: 'lifetime_points', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingLoyaltyAccount.prototype, "lifetimePoints", void 0);
__decorate([
    Property({ name: 'tier_key', type: 'text', default: 'bronze' }),
    __metadata("design:type", String)
], MarketingLoyaltyAccount.prototype, "tierKey", void 0);
__decorate([
    Property({ name: 'tier_locked_manual', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingLoyaltyAccount.prototype, "tierLockedManual", void 0);
__decorate([
    Property({ name: 'tier_at_risk_until', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyAccount.prototype, "tierAtRiskUntil", void 0);
__decorate([
    Property({ name: 'qualifying_spend', type: 'decimal', default: 0 }),
    __metadata("design:type", String)
], MarketingLoyaltyAccount.prototype, "qualifyingSpend", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_138 = typeof Date !== "undefined" && Date) === "function" ? _138 : Object)
], MarketingLoyaltyAccount.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_139 = typeof Date !== "undefined" && Date) === "function" ? _139 : Object)
], MarketingLoyaltyAccount.prototype, "updatedAt", void 0);
MarketingLoyaltyAccount = __decorate([
    Entity({ tableName: 'marketing_loyalty_accounts' }),
    Unique({ name: 'marketing_loyalty_accounts_subject_uq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
], MarketingLoyaltyAccount);
export { MarketingLoyaltyAccount };
let MarketingLoyaltyLedger = class MarketingLoyaltyLedger {
    constructor() {
        this.status = 'available';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingLoyaltyLedger.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyLedger.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyLedger.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'account_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyLedger.prototype, "accountId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyLedger.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'int' }),
    __metadata("design:type", Number)
], MarketingLoyaltyLedger.prototype, "delta", void 0);
__decorate([
    Property({ name: 'balance_after', type: 'int' }),
    __metadata("design:type", Number)
], MarketingLoyaltyLedger.prototype, "balanceAfter", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingLoyaltyLedger.prototype, "kind", void 0);
__decorate([
    Property({ type: 'text', default: 'available' }),
    __metadata("design:type", String)
], MarketingLoyaltyLedger.prototype, "status", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyLedger.prototype, "reason", void 0);
__decorate([
    Property({ name: 'order_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyLedger.prototype, "orderId", void 0);
__decorate([
    Property({ name: 'actor_user_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyLedger.prototype, "actorUserId", void 0);
__decorate([
    Property({ name: 'available_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyLedger.prototype, "availableAt", void 0);
__decorate([
    Property({ name: 'expires_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyLedger.prototype, "expiresAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_142 = typeof Date !== "undefined" && Date) === "function" ? _142 : Object)
], MarketingLoyaltyLedger.prototype, "createdAt", void 0);
MarketingLoyaltyLedger = __decorate([
    Entity({ tableName: 'marketing_loyalty_ledger' }),
    Index({ name: 'marketing_loyalty_ledger_account_idx', properties: ['tenantId', 'organizationId', 'accountId', 'createdAt'] })
], MarketingLoyaltyLedger);
export { MarketingLoyaltyLedger };
let MarketingLoyaltyRedemption = class MarketingLoyaltyRedemption {
    constructor() {
        this.status = 'issued';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingLoyaltyRedemption.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyRedemption.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyRedemption.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'account_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyRedemption.prototype, "accountId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyRedemption.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'reward_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingLoyaltyRedemption.prototype, "rewardId", void 0);
__decorate([
    Property({ name: 'points_spent', type: 'int' }),
    __metadata("design:type", Number)
], MarketingLoyaltyRedemption.prototype, "pointsSpent", void 0);
__decorate([
    Property({ name: 'coupon_code', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyRedemption.prototype, "couponCode", void 0);
__decorate([
    Property({ type: 'text', default: 'issued' }),
    __metadata("design:type", String)
], MarketingLoyaltyRedemption.prototype, "status", void 0);
__decorate([
    Property({ name: 'expires_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingLoyaltyRedemption.prototype, "expiresAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_144 = typeof Date !== "undefined" && Date) === "function" ? _144 : Object)
], MarketingLoyaltyRedemption.prototype, "createdAt", void 0);
MarketingLoyaltyRedemption = __decorate([
    Entity({ tableName: 'marketing_loyalty_redemptions' }),
    Index({ name: 'marketing_loyalty_redemptions_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'createdAt'] })
], MarketingLoyaltyRedemption);
export { MarketingLoyaltyRedemption };
let MarketingGrowthRecommendation = class MarketingGrowthRecommendation {
    constructor() {
        this.priority = 'high';
        this.evidence = {};
        this.status = 'open';
        this.plan = {};
        this.draftIds = [];
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingGrowthRecommendation.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingGrowthRecommendation.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingGrowthRecommendation.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingGrowthRecommendation.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingGrowthRecommendation.prototype, "kind", void 0);
__decorate([
    Property({ type: 'text', default: 'high' }),
    __metadata("design:type", String)
], MarketingGrowthRecommendation.prototype, "priority", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingGrowthRecommendation.prototype, "title", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_145 = typeof Record !== "undefined" && Record) === "function" ? _145 : Object)
], MarketingGrowthRecommendation.prototype, "evidence", void 0);
__decorate([
    Property({ name: 'estimated_impact', type: 'decimal', nullable: true }),
    __metadata("design:type", Object)
], MarketingGrowthRecommendation.prototype, "estimatedImpact", void 0);
__decorate([
    Property({ type: 'text', default: 'open' }),
    __metadata("design:type", String)
], MarketingGrowthRecommendation.prototype, "status", void 0);
__decorate([
    Property({ name: 'snoozed_until', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingGrowthRecommendation.prototype, "snoozedUntil", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_147 = typeof Record !== "undefined" && Record) === "function" ? _147 : Object)
], MarketingGrowthRecommendation.prototype, "plan", void 0);
__decorate([
    Property({ name: 'draft_ids', type: 'jsonb' }),
    __metadata("design:type", Array)
], MarketingGrowthRecommendation.prototype, "draftIds", void 0);
__decorate([
    Property({ name: 'detected_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_148 = typeof Date !== "undefined" && Date) === "function" ? _148 : Object)
], MarketingGrowthRecommendation.prototype, "detectedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_149 = typeof Date !== "undefined" && Date) === "function" ? _149 : Object)
], MarketingGrowthRecommendation.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_150 = typeof Date !== "undefined" && Date) === "function" ? _150 : Object)
], MarketingGrowthRecommendation.prototype, "updatedAt", void 0);
MarketingGrowthRecommendation = __decorate([
    Entity({ tableName: 'marketing_growth_recommendations' }),
    Index({ name: 'marketing_growth_recommendations_inbox_idx', properties: ['tenantId', 'organizationId', 'status', 'detectedAt'] })
], MarketingGrowthRecommendation);
export { MarketingGrowthRecommendation };
let MarketingFatiguePolicy = class MarketingFatiguePolicy {
    constructor() {
        this.enabled = false;
        this.scope = 'tenant';
        this.max24h = 2;
        this.max7d = 5;
        this.channelCaps = {};
        this.allowHighPriorityOverflow = false;
        this.onLimit = 'defer_until_slot';
        this.maxDeferHours = 48;
        this.respectQuietHours = true;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingFatiguePolicy.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingFatiguePolicy.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingFatiguePolicy.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingFatiguePolicy.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingFatiguePolicy.prototype, "enabled", void 0);
__decorate([
    Property({ type: 'text', default: 'tenant' }),
    __metadata("design:type", String)
], MarketingFatiguePolicy.prototype, "scope", void 0);
__decorate([
    Property({ name: 'max_24h', type: 'int', default: 2 }),
    __metadata("design:type", Number)
], MarketingFatiguePolicy.prototype, "max24h", void 0);
__decorate([
    Property({ name: 'max_7d', type: 'int', default: 5 }),
    __metadata("design:type", Number)
], MarketingFatiguePolicy.prototype, "max7d", void 0);
__decorate([
    Property({ name: 'max_30d', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingFatiguePolicy.prototype, "max30d", void 0);
__decorate([
    Property({ name: 'channel_caps', type: 'jsonb' }),
    __metadata("design:type", typeof (_151 = typeof Record !== "undefined" && Record) === "function" ? _151 : Object)
], MarketingFatiguePolicy.prototype, "channelCaps", void 0);
__decorate([
    Property({ name: 'allow_high_priority_overflow', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingFatiguePolicy.prototype, "allowHighPriorityOverflow", void 0);
__decorate([
    Property({ name: 'on_limit', type: 'text', default: 'defer_until_slot' }),
    __metadata("design:type", String)
], MarketingFatiguePolicy.prototype, "onLimit", void 0);
__decorate([
    Property({ name: 'max_defer_hours', type: 'int', default: 48 }),
    __metadata("design:type", Number)
], MarketingFatiguePolicy.prototype, "maxDeferHours", void 0);
__decorate([
    Property({ name: 'respect_quiet_hours', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingFatiguePolicy.prototype, "respectQuietHours", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_152 = typeof Date !== "undefined" && Date) === "function" ? _152 : Object)
], MarketingFatiguePolicy.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_153 = typeof Date !== "undefined" && Date) === "function" ? _153 : Object)
], MarketingFatiguePolicy.prototype, "updatedAt", void 0);
MarketingFatiguePolicy = __decorate([
    Entity({ tableName: 'marketing_fatigue_policies' })
], MarketingFatiguePolicy);
export { MarketingFatiguePolicy };
let MarketingFatigueDecision = class MarketingFatigueDecision {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingFatigueDecision.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingFatigueDecision.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingFatigueDecision.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingFatigueDecision.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingFatigueDecision.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingFatigueDecision.prototype, "runId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingFatigueDecision.prototype, "channel", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingFatigueDecision.prototype, "priority", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingFatigueDecision.prototype, "action", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingFatigueDecision.prototype, "reason", void 0);
__decorate([
    Property({ name: 'deferred_until', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingFatigueDecision.prototype, "deferredUntil", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_155 = typeof Date !== "undefined" && Date) === "function" ? _155 : Object)
], MarketingFatigueDecision.prototype, "createdAt", void 0);
MarketingFatigueDecision = __decorate([
    Entity({ tableName: 'marketing_fatigue_decisions' }),
    Index({ name: 'marketing_fatigue_decisions_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId', 'createdAt'] })
], MarketingFatigueDecision);
export { MarketingFatigueDecision };
let MarketingInvoiceGuardPolicy = class MarketingInvoiceGuardPolicy {
    constructor() {
        this.enabled = false;
        this.graceDays = 7;
        this.minAmount = '100';
        this.entityScope = 'company_and_contacts';
        this.action = 'pause_until_paid';
        this.allowQuoteFollowup = false;
        this.lastSweepCustomers = 0;
        this.skippedUnlinkedInvoices = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardPolicy.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardPolicy.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardPolicy.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingInvoiceGuardPolicy.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingInvoiceGuardPolicy.prototype, "enabled", void 0);
__decorate([
    Property({ name: 'grace_days', type: 'int', default: 7 }),
    __metadata("design:type", Number)
], MarketingInvoiceGuardPolicy.prototype, "graceDays", void 0);
__decorate([
    Property({ name: 'min_amount', type: 'numeric', default: '100' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardPolicy.prototype, "minAmount", void 0);
__decorate([
    Property({ name: 'entity_scope', type: 'text', default: 'company_and_contacts' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardPolicy.prototype, "entityScope", void 0);
__decorate([
    Property({ type: 'text', default: 'pause_until_paid' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardPolicy.prototype, "action", void 0);
__decorate([
    Property({ name: 'allow_quote_followup', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingInvoiceGuardPolicy.prototype, "allowQuoteFollowup", void 0);
__decorate([
    Property({ name: 'last_swept_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingInvoiceGuardPolicy.prototype, "lastSweptAt", void 0);
__decorate([
    Property({ name: 'last_sweep_customers', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingInvoiceGuardPolicy.prototype, "lastSweepCustomers", void 0);
__decorate([
    Property({ name: 'skipped_unlinked_invoices', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingInvoiceGuardPolicy.prototype, "skippedUnlinkedInvoices", void 0);
__decorate([
    Property({ name: 'last_sweep_error', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingInvoiceGuardPolicy.prototype, "lastSweepError", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_157 = typeof Date !== "undefined" && Date) === "function" ? _157 : Object)
], MarketingInvoiceGuardPolicy.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_158 = typeof Date !== "undefined" && Date) === "function" ? _158 : Object)
], MarketingInvoiceGuardPolicy.prototype, "updatedAt", void 0);
MarketingInvoiceGuardPolicy = __decorate([
    Entity({ tableName: 'marketing_invoice_guard_policies' }),
    Index({ name: 'marketing_invoice_guard_policies_scope_idx', properties: ['tenantId', 'organizationId'] })
], MarketingInvoiceGuardPolicy);
export { MarketingInvoiceGuardPolicy };
let MarketingInvoiceGuardState = class MarketingInvoiceGuardState {
    constructor() {
        this.active = false;
        this.overdueInvoiceCount = 0;
        this.totalOverdueBaseAmount = '0';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardState.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardState.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardState.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardState.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'company_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingInvoiceGuardState.prototype, "companyEntityId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingInvoiceGuardState.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingInvoiceGuardState.prototype, "active", void 0);
__decorate([
    Property({ name: 'overdue_invoice_count', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingInvoiceGuardState.prototype, "overdueInvoiceCount", void 0);
__decorate([
    Property({ name: 'total_overdue_base_amount', type: 'numeric', default: '0' }),
    __metadata("design:type", String)
], MarketingInvoiceGuardState.prototype, "totalOverdueBaseAmount", void 0);
__decorate([
    Property({ name: 'invoice_summary', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingInvoiceGuardState.prototype, "invoiceSummary", void 0);
__decorate([
    Property({ name: 'last_swept_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingInvoiceGuardState.prototype, "lastSweptAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_161 = typeof Date !== "undefined" && Date) === "function" ? _161 : Object)
], MarketingInvoiceGuardState.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_162 = typeof Date !== "undefined" && Date) === "function" ? _162 : Object)
], MarketingInvoiceGuardState.prototype, "updatedAt", void 0);
MarketingInvoiceGuardState = __decorate([
    Entity({ tableName: 'marketing_invoice_guard_states' }),
    Unique({ name: 'marketing_invoice_guard_states_subject_uq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] }),
    Index({ name: 'marketing_invoice_guard_states_active_idx', properties: ['tenantId', 'organizationId', 'active'] })
], MarketingInvoiceGuardState);
export { MarketingInvoiceGuardState };
let MarketingBanditState = class MarketingBanditState {
    constructor() {
        this.goal = 'net_revenue';
        this.explorationFloor = '0.10';
        this.minSampleSize = 100;
        this.minConversions = 15;
        this.coldStart = true;
        this.weights = {};
        this.stats = {};
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingBanditState.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingBanditState.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingBanditState.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingBanditState.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingBanditState.prototype, "stepId", void 0);
__decorate([
    Property({ type: 'text', default: 'net_revenue' }),
    __metadata("design:type", String)
], MarketingBanditState.prototype, "goal", void 0);
__decorate([
    Property({ name: 'exploration_floor', type: 'numeric', default: '0.10' }),
    __metadata("design:type", String)
], MarketingBanditState.prototype, "explorationFloor", void 0);
__decorate([
    Property({ name: 'min_sample_size', type: 'int', default: 100 }),
    __metadata("design:type", Number)
], MarketingBanditState.prototype, "minSampleSize", void 0);
__decorate([
    Property({ name: 'min_conversions', type: 'int', default: 15 }),
    __metadata("design:type", Number)
], MarketingBanditState.prototype, "minConversions", void 0);
__decorate([
    Property({ name: 'locked_winner', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingBanditState.prototype, "lockedWinner", void 0);
__decorate([
    Property({ name: 'cold_start', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingBanditState.prototype, "coldStart", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_163 = typeof Record !== "undefined" && Record) === "function" ? _163 : Object)
], MarketingBanditState.prototype, "weights", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_164 = typeof Record !== "undefined" && Record) === "function" ? _164 : Object)
], MarketingBanditState.prototype, "stats", void 0);
__decorate([
    Property({ name: 'last_recalculated_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingBanditState.prototype, "lastRecalculatedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_166 = typeof Date !== "undefined" && Date) === "function" ? _166 : Object)
], MarketingBanditState.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_167 = typeof Date !== "undefined" && Date) === "function" ? _167 : Object)
], MarketingBanditState.prototype, "updatedAt", void 0);
MarketingBanditState = __decorate([
    Entity({ tableName: 'marketing_bandit_states' }),
    Unique({ name: 'marketing_bandit_states_step_uq', properties: ['tenantId', 'organizationId', 'campaignId', 'stepId'] })
], MarketingBanditState);
export { MarketingBanditState };
let MarketingBanditWeightLog = class MarketingBanditWeightLog {
    constructor() {
        this.previousWeights = {};
        this.nextWeights = {};
        this.stats = {};
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingBanditWeightLog.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingBanditWeightLog.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingBanditWeightLog.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingBanditWeightLog.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingBanditWeightLog.prototype, "stepId", void 0);
__decorate([
    Property({ name: 'previous_weights', type: 'jsonb' }),
    __metadata("design:type", typeof (_168 = typeof Record !== "undefined" && Record) === "function" ? _168 : Object)
], MarketingBanditWeightLog.prototype, "previousWeights", void 0);
__decorate([
    Property({ name: 'next_weights', type: 'jsonb' }),
    __metadata("design:type", typeof (_169 = typeof Record !== "undefined" && Record) === "function" ? _169 : Object)
], MarketingBanditWeightLog.prototype, "nextWeights", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_170 = typeof Record !== "undefined" && Record) === "function" ? _170 : Object)
], MarketingBanditWeightLog.prototype, "stats", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_171 = typeof Date !== "undefined" && Date) === "function" ? _171 : Object)
], MarketingBanditWeightLog.prototype, "createdAt", void 0);
MarketingBanditWeightLog = __decorate([
    Entity({ tableName: 'marketing_bandit_weight_logs' }),
    Index({ name: 'marketing_bandit_weight_logs_step_idx', properties: ['tenantId', 'organizationId', 'campaignId', 'stepId', 'createdAt'] })
], MarketingBanditWeightLog);
export { MarketingBanditWeightLog };
let MarketingDomainWarmupPlan = class MarketingDomainWarmupPlan {
    constructor() {
        this.status = 'draft';
        this.dayIndex = 0;
        this.startPerDay = 200;
        this.targetPerDay = 20000;
        this.profile = 'standard';
        this.bounceBrake = '0.02';
        this.spamBrake = '0.001';
        this.prioritizeEngaged = true;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingDomainWarmupPlan.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'communication_channel_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "communicationChannelId", void 0);
__decorate([
    Property({ name: 'channel_label', type: 'text' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "channelLabel", void 0);
__decorate([
    Property({ type: 'text', default: 'draft' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "status", void 0);
__decorate([
    Property({ name: 'day_index', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingDomainWarmupPlan.prototype, "dayIndex", void 0);
__decorate([
    Property({ name: 'start_per_day', type: 'int', default: 200 }),
    __metadata("design:type", Number)
], MarketingDomainWarmupPlan.prototype, "startPerDay", void 0);
__decorate([
    Property({ name: 'target_per_day', type: 'int', default: 20000 }),
    __metadata("design:type", Number)
], MarketingDomainWarmupPlan.prototype, "targetPerDay", void 0);
__decorate([
    Property({ type: 'text', default: 'standard' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "profile", void 0);
__decorate([
    Property({ name: 'custom_rate', type: 'numeric', nullable: true }),
    __metadata("design:type", Object)
], MarketingDomainWarmupPlan.prototype, "customRate", void 0);
__decorate([
    Property({ name: 'bounce_brake', type: 'numeric', default: '0.02' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "bounceBrake", void 0);
__decorate([
    Property({ name: 'spam_brake', type: 'numeric', default: '0.001' }),
    __metadata("design:type", String)
], MarketingDomainWarmupPlan.prototype, "spamBrake", void 0);
__decorate([
    Property({ name: 'prioritize_engaged', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingDomainWarmupPlan.prototype, "prioritizeEngaged", void 0);
__decorate([
    Property({ name: 'brake_reason', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingDomainWarmupPlan.prototype, "brakeReason", void 0);
__decorate([
    Property({ name: 'paused_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingDomainWarmupPlan.prototype, "pausedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_173 = typeof Date !== "undefined" && Date) === "function" ? _173 : Object)
], MarketingDomainWarmupPlan.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_174 = typeof Date !== "undefined" && Date) === "function" ? _174 : Object)
], MarketingDomainWarmupPlan.prototype, "updatedAt", void 0);
MarketingDomainWarmupPlan = __decorate([
    Entity({ tableName: 'marketing_domain_warmup_plans' }),
    Index({ name: 'marketing_domain_warmup_plans_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
], MarketingDomainWarmupPlan);
export { MarketingDomainWarmupPlan };
let MarketingDomainWarmupDailyLog = class MarketingDomainWarmupDailyLog {
    constructor() {
        this.sent = 0;
        this.hardBounces = 0;
        this.complaints = 0;
        this.queued = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingDomainWarmupDailyLog.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDomainWarmupDailyLog.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDomainWarmupDailyLog.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'plan_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingDomainWarmupDailyLog.prototype, "planId", void 0);
__decorate([
    Property({ type: 'date' }),
    __metadata("design:type", String)
], MarketingDomainWarmupDailyLog.prototype, "day", void 0);
__decorate([
    Property({ name: 'daily_limit', type: 'int' }),
    __metadata("design:type", Number)
], MarketingDomainWarmupDailyLog.prototype, "dailyLimit", void 0);
__decorate([
    Property({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingDomainWarmupDailyLog.prototype, "sent", void 0);
__decorate([
    Property({ name: 'hard_bounces', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingDomainWarmupDailyLog.prototype, "hardBounces", void 0);
__decorate([
    Property({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingDomainWarmupDailyLog.prototype, "complaints", void 0);
__decorate([
    Property({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingDomainWarmupDailyLog.prototype, "queued", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_175 = typeof Date !== "undefined" && Date) === "function" ? _175 : Object)
], MarketingDomainWarmupDailyLog.prototype, "createdAt", void 0);
MarketingDomainWarmupDailyLog = __decorate([
    Entity({ tableName: 'marketing_domain_warmup_daily_logs' }),
    Unique({ name: 'marketing_domain_warmup_daily_logs_day_uq', properties: ['planId', 'day'] })
], MarketingDomainWarmupDailyLog);
export { MarketingDomainWarmupDailyLog };
let MarketingSunsetPolicy = class MarketingSunsetPolicy {
    constructor() {
        this.enabled = false;
        this.inactiveDays = 120;
        this.minCampaigns = 6;
        this.ignoreAppleMpp = true;
        this.excludeRecentBuyersDays = 180;
        this.excludeVip = true;
        this.excludeOpenDeal = true;
        this.winbackDays = 14;
        this.afterWinback = 'suppress';
        this.lastPreviewCount = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSunsetPolicy.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSunsetPolicy.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSunsetPolicy.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingSunsetPolicy.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingSunsetPolicy.prototype, "enabled", void 0);
__decorate([
    Property({ name: 'inactive_days', type: 'int', default: 120 }),
    __metadata("design:type", Number)
], MarketingSunsetPolicy.prototype, "inactiveDays", void 0);
__decorate([
    Property({ name: 'min_campaigns', type: 'int', default: 6 }),
    __metadata("design:type", Number)
], MarketingSunsetPolicy.prototype, "minCampaigns", void 0);
__decorate([
    Property({ name: 'ignore_apple_mpp', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingSunsetPolicy.prototype, "ignoreAppleMpp", void 0);
__decorate([
    Property({ name: 'exclude_recent_buyers_days', type: 'int', default: 180 }),
    __metadata("design:type", Number)
], MarketingSunsetPolicy.prototype, "excludeRecentBuyersDays", void 0);
__decorate([
    Property({ name: 'exclude_vip', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingSunsetPolicy.prototype, "excludeVip", void 0);
__decorate([
    Property({ name: 'exclude_open_deal', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingSunsetPolicy.prototype, "excludeOpenDeal", void 0);
__decorate([
    Property({ name: 'winback_campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingSunsetPolicy.prototype, "winbackCampaignId", void 0);
__decorate([
    Property({ name: 'winback_days', type: 'int', default: 14 }),
    __metadata("design:type", Number)
], MarketingSunsetPolicy.prototype, "winbackDays", void 0);
__decorate([
    Property({ name: 'after_winback', type: 'text', default: 'suppress' }),
    __metadata("design:type", String)
], MarketingSunsetPolicy.prototype, "afterWinback", void 0);
__decorate([
    Property({ name: 'last_preview_count', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingSunsetPolicy.prototype, "lastPreviewCount", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_176 = typeof Date !== "undefined" && Date) === "function" ? _176 : Object)
], MarketingSunsetPolicy.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_177 = typeof Date !== "undefined" && Date) === "function" ? _177 : Object)
], MarketingSunsetPolicy.prototype, "updatedAt", void 0);
MarketingSunsetPolicy = __decorate([
    Entity({ tableName: 'marketing_sunset_policies' }),
    Index({ name: 'marketing_sunset_policies_scope_idx', properties: ['tenantId', 'organizationId'] })
], MarketingSunsetPolicy);
export { MarketingSunsetPolicy };
let MarketingSunsetState = class MarketingSunsetState {
    constructor() {
        this.status = 'watching';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSunsetState.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSunsetState.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSunsetState.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSunsetState.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ type: 'text', default: 'watching' }),
    __metadata("design:type", String)
], MarketingSunsetState.prototype, "status", void 0);
__decorate([
    Property({ name: 'winback_started_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSunsetState.prototype, "winbackStartedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_179 = typeof Date !== "undefined" && Date) === "function" ? _179 : Object)
], MarketingSunsetState.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_180 = typeof Date !== "undefined" && Date) === "function" ? _180 : Object)
], MarketingSunsetState.prototype, "updatedAt", void 0);
MarketingSunsetState = __decorate([
    Entity({ tableName: 'marketing_sunset_states' }),
    Unique({ name: 'marketing_sunset_states_subject_uq', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
], MarketingSunsetState);
export { MarketingSunsetState };
let MarketingGdprAuditExport = class MarketingGdprAuditExport {
    constructor() {
        this.scopeKind = 'subject';
        this.format = 'zip';
        this.payload = {};
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingGdprAuditExport.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingGdprAuditExport.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingGdprAuditExport.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'scope_kind', type: 'text' }),
    __metadata("design:type", String)
], MarketingGdprAuditExport.prototype, "scopeKind", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingGdprAuditExport.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'period_from', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingGdprAuditExport.prototype, "periodFrom", void 0);
__decorate([
    Property({ name: 'period_to', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingGdprAuditExport.prototype, "periodTo", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingGdprAuditExport.prototype, "format", void 0);
__decorate([
    Property({ name: 'file_sha256', type: 'text' }),
    __metadata("design:type", String)
], MarketingGdprAuditExport.prototype, "fileSha256", void 0);
__decorate([
    Property({ type: 'jsonb' }),
    __metadata("design:type", typeof (_183 = typeof Record !== "undefined" && Record) === "function" ? _183 : Object)
], MarketingGdprAuditExport.prototype, "payload", void 0);
__decorate([
    Property({ name: 'generated_by', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingGdprAuditExport.prototype, "generatedBy", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_184 = typeof Date !== "undefined" && Date) === "function" ? _184 : Object)
], MarketingGdprAuditExport.prototype, "createdAt", void 0);
MarketingGdprAuditExport = __decorate([
    Entity({ tableName: 'marketing_gdpr_audit_exports' }),
    Index({ name: 'marketing_gdpr_audit_exports_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
], MarketingGdprAuditExport);
export { MarketingGdprAuditExport };
let MarketingAdSyncConnection = class MarketingAdSyncConnection {
    constructor() {
        this.status = 'disconnected';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingAdSyncConnection.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncConnection.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncConnection.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingAdSyncConnection.prototype, "platform", void 0);
__decorate([
    Property({ type: 'text', default: 'disconnected' }),
    __metadata("design:type", String)
], MarketingAdSyncConnection.prototype, "status", void 0);
__decorate([
    Property({ name: 'account_label', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncConnection.prototype, "accountLabel", void 0);
__decorate([
    Property({ name: 'account_external_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncConnection.prototype, "accountExternalId", void 0);
__decorate([
    Property({ name: 'token_expires_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncConnection.prototype, "tokenExpiresAt", void 0);
__decorate([
    Property({ name: 'last_error', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncConnection.prototype, "lastError", void 0);
__decorate([
    Property({ name: 'webhook_url', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncConnection.prototype, "webhookUrl", void 0);
__decorate([
    Property({ name: 'webhook_secret', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncConnection.prototype, "webhookSecret", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_186 = typeof Date !== "undefined" && Date) === "function" ? _186 : Object)
], MarketingAdSyncConnection.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_187 = typeof Date !== "undefined" && Date) === "function" ? _187 : Object)
], MarketingAdSyncConnection.prototype, "updatedAt", void 0);
MarketingAdSyncConnection = __decorate([
    Entity({ tableName: 'marketing_ad_sync_connections' }),
    Unique({ name: 'marketing_ad_sync_connections_platform_uq', properties: ['tenantId', 'organizationId', 'platform'] })
], MarketingAdSyncConnection);
export { MarketingAdSyncConnection };
let MarketingAdSyncRule = class MarketingAdSyncRule {
    constructor() {
        this.status = 'draft';
        this.excludeRecentBuyers = true;
        this.excludeRecentBuyerDays = 14;
        this.excludeHoldout = true;
        this.excludeDebtors = false;
        this.frequency = '6h';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingAdSyncRule.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncRule.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncRule.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRule.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'segment_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRule.prototype, "segmentId", void 0);
__decorate([
    Property({ name: 'static_list_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRule.prototype, "staticListId", void 0);
__decorate([
    Property({ name: 'holdout_group_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRule.prototype, "holdoutGroupId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingAdSyncRule.prototype, "platform", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingAdSyncRule.prototype, "mode", void 0);
__decorate([
    Property({ name: 'audience_external_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRule.prototype, "audienceExternalId", void 0);
__decorate([
    Property({ name: 'audience_label', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRule.prototype, "audienceLabel", void 0);
__decorate([
    Property({ type: 'text', default: 'draft' }),
    __metadata("design:type", String)
], MarketingAdSyncRule.prototype, "status", void 0);
__decorate([
    Property({ name: 'exclude_recent_buyers', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingAdSyncRule.prototype, "excludeRecentBuyers", void 0);
__decorate([
    Property({ name: 'exclude_recent_buyer_days', type: 'int', default: 14 }),
    __metadata("design:type", Number)
], MarketingAdSyncRule.prototype, "excludeRecentBuyerDays", void 0);
__decorate([
    Property({ name: 'exclude_holdout', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingAdSyncRule.prototype, "excludeHoldout", void 0);
__decorate([
    Property({ name: 'exclude_debtors', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingAdSyncRule.prototype, "excludeDebtors", void 0);
__decorate([
    Property({ type: 'text', default: '6h' }),
    __metadata("design:type", String)
], MarketingAdSyncRule.prototype, "frequency", void 0);
__decorate([
    Property({ name: 'last_run_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRule.prototype, "lastRunAt", void 0);
__decorate([
    Property({ name: 'last_match_rate', type: 'numeric', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRule.prototype, "lastMatchRate", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_189 = typeof Date !== "undefined" && Date) === "function" ? _189 : Object)
], MarketingAdSyncRule.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_190 = typeof Date !== "undefined" && Date) === "function" ? _190 : Object)
], MarketingAdSyncRule.prototype, "updatedAt", void 0);
MarketingAdSyncRule = __decorate([
    Entity({ tableName: 'marketing_ad_sync_rules' }),
    Index({ name: 'marketing_ad_sync_rules_scope_idx', properties: ['tenantId', 'organizationId', 'status'] })
], MarketingAdSyncRule);
export { MarketingAdSyncRule };
let MarketingAdSyncMembership = class MarketingAdSyncMembership {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingAdSyncMembership.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncMembership.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncMembership.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'rule_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncMembership.prototype, "ruleId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncMembership.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'identifier_hash', type: 'text' }),
    __metadata("design:type", String)
], MarketingAdSyncMembership.prototype, "identifierHash", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_191 = typeof Date !== "undefined" && Date) === "function" ? _191 : Object)
], MarketingAdSyncMembership.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_192 = typeof Date !== "undefined" && Date) === "function" ? _192 : Object)
], MarketingAdSyncMembership.prototype, "updatedAt", void 0);
MarketingAdSyncMembership = __decorate([
    Entity({ tableName: 'marketing_ad_sync_memberships' }),
    Unique({ name: 'marketing_ad_sync_memberships_hash_uq', properties: ['ruleId', 'identifierHash'] }),
    Index({ name: 'marketing_ad_sync_memberships_subject_idx', properties: ['tenantId', 'organizationId', 'subjectEntityId'] })
], MarketingAdSyncMembership);
export { MarketingAdSyncMembership };
let MarketingAdSyncRun = class MarketingAdSyncRun {
    constructor() {
        this.status = 'ok';
        this.addedCount = 0;
        this.removedCount = 0;
        this.filteredCount = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingAdSyncRun.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncRun.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncRun.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'rule_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAdSyncRun.prototype, "ruleId", void 0);
__decorate([
    Property({ type: 'text', default: 'ok' }),
    __metadata("design:type", String)
], MarketingAdSyncRun.prototype, "status", void 0);
__decorate([
    Property({ name: 'added_count', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingAdSyncRun.prototype, "addedCount", void 0);
__decorate([
    Property({ name: 'removed_count', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingAdSyncRun.prototype, "removedCount", void 0);
__decorate([
    Property({ name: 'filtered_count', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingAdSyncRun.prototype, "filteredCount", void 0);
__decorate([
    Property({ name: 'match_rate', type: 'numeric', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRun.prototype, "matchRate", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAdSyncRun.prototype, "error", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_193 = typeof Date !== "undefined" && Date) === "function" ? _193 : Object)
], MarketingAdSyncRun.prototype, "createdAt", void 0);
MarketingAdSyncRun = __decorate([
    Entity({ tableName: 'marketing_ad_sync_runs' }),
    Index({ name: 'marketing_ad_sync_runs_rule_idx', properties: ['tenantId', 'organizationId', 'ruleId', 'createdAt'] })
], MarketingAdSyncRun);
export { MarketingAdSyncRun };
let MarketingChannelProviderConfig = class MarketingChannelProviderConfig {
    constructor() {
        this.status = 'disconnected';
        this.isDefault = false;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingChannelProviderConfig.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingChannelProviderConfig.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingChannelProviderConfig.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'channel_type', type: 'text' }),
    __metadata("design:type", String)
], MarketingChannelProviderConfig.prototype, "channelType", void 0);
__decorate([
    Property({ name: 'provider_key', type: 'text' }),
    __metadata("design:type", String)
], MarketingChannelProviderConfig.prototype, "providerKey", void 0);
__decorate([
    Property({ type: 'text', default: 'disconnected' }),
    __metadata("design:type", String)
], MarketingChannelProviderConfig.prototype, "status", void 0);
__decorate([
    Property({ name: 'is_default', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingChannelProviderConfig.prototype, "isDefault", void 0);
__decorate([
    Property({ name: 'sender_config_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "senderConfigJson", void 0);
__decorate([
    Property({ name: 'dns_last_checked_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "dnsLastCheckedAt", void 0);
__decorate([
    Property({ name: 'dns_status_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "dnsStatusJson", void 0);
__decorate([
    Property({ name: 'credential_ref_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "credentialRefId", void 0);
__decorate([
    Property({ name: 'api_key', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "apiKey", void 0);
__decorate([
    Property({ name: 'webhook_secret', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "webhookSecret", void 0);
__decorate([
    Property({ name: 'smtp_password', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "smtpPassword", void 0);
__decorate([
    Property({ name: 'key_mask', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "keyMask", void 0);
__decorate([
    Property({ name: 'last_error', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "lastError", void 0);
__decorate([
    Property({ name: 'last_health_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "lastHealthAt", void 0);
__decorate([
    Property({ name: 'adapter_source', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingChannelProviderConfig.prototype, "adapterSource", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_198 = typeof Date !== "undefined" && Date) === "function" ? _198 : Object)
], MarketingChannelProviderConfig.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_199 = typeof Date !== "undefined" && Date) === "function" ? _199 : Object)
], MarketingChannelProviderConfig.prototype, "updatedAt", void 0);
MarketingChannelProviderConfig = __decorate([
    Entity({ tableName: 'marketing_channel_provider_configs' }),
    Index({ name: 'marketing_channel_provider_configs_scope_idx', properties: ['tenantId', 'organizationId', 'channelType'] })
], MarketingChannelProviderConfig);
export { MarketingChannelProviderConfig };
let MarketingEcosystemConnectorConfig = class MarketingEcosystemConnectorConfig {
    constructor() {
        this.status = 'disconnected';
        this.paused = false;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingEcosystemConnectorConfig.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEcosystemConnectorConfig.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEcosystemConnectorConfig.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'connector_type', type: 'text' }),
    __metadata("design:type", String)
], MarketingEcosystemConnectorConfig.prototype, "connectorType", void 0);
__decorate([
    Property({ type: 'text', default: 'disconnected' }),
    __metadata("design:type", String)
], MarketingEcosystemConnectorConfig.prototype, "status", void 0);
__decorate([
    Property({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingEcosystemConnectorConfig.prototype, "paused", void 0);
__decorate([
    Property({ name: 'credential_ref_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "credentialRefId", void 0);
__decorate([
    Property({ name: 'channel_meta_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "channelMetaJson", void 0);
__decorate([
    Property({ name: 'inbound_token_hash', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "inboundTokenHash", void 0);
__decorate([
    Property({ name: 'webhook_url', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "webhookUrl", void 0);
__decorate([
    Property({ name: 'bot_token', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "botToken", void 0);
__decorate([
    Property({ name: 'hmac_secret', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "hmacSecret", void 0);
__decorate([
    Property({ name: 'inbound_token', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "inboundToken", void 0);
__decorate([
    Property({ name: 'secret_mask', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "secretMask", void 0);
__decorate([
    Property({ name: 'last_error', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemConnectorConfig.prototype, "lastError", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_201 = typeof Date !== "undefined" && Date) === "function" ? _201 : Object)
], MarketingEcosystemConnectorConfig.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_202 = typeof Date !== "undefined" && Date) === "function" ? _202 : Object)
], MarketingEcosystemConnectorConfig.prototype, "updatedAt", void 0);
MarketingEcosystemConnectorConfig = __decorate([
    Entity({ tableName: 'marketing_ecosystem_connector_configs' }),
    Index({ name: 'marketing_ecosystem_connector_configs_scope_idx', properties: ['tenantId', 'organizationId', 'connectorType'] })
], MarketingEcosystemConnectorConfig);
export { MarketingEcosystemConnectorConfig };
let MarketingAnalyticsUtmConfig = class MarketingAnalyticsUtmConfig {
    constructor() {
        this.utmEnabled = false;
        this.preserveManualUtm = true;
        this.ga4Enabled = false;
        this.posthogEnabled = false;
        this.posthogRegion = 'eu';
        this.ga4Sent24h = 0;
        this.posthogSent24h = 0;
        this.ga4Errors24h = 0;
        this.posthogErrors24h = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingAnalyticsUtmConfig.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAnalyticsUtmConfig.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingAnalyticsUtmConfig.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'utm_enabled', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingAnalyticsUtmConfig.prototype, "utmEnabled", void 0);
__decorate([
    Property({ name: 'utm_channels_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "utmChannelsJson", void 0);
__decorate([
    Property({ name: 'utm_template_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "utmTemplateJson", void 0);
__decorate([
    Property({ name: 'preserve_manual_utm', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingAnalyticsUtmConfig.prototype, "preserveManualUtm", void 0);
__decorate([
    Property({ name: 'ga4_enabled', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingAnalyticsUtmConfig.prototype, "ga4Enabled", void 0);
__decorate([
    Property({ name: 'posthog_enabled', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingAnalyticsUtmConfig.prototype, "posthogEnabled", void 0);
__decorate([
    Property({ name: 'events_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "eventsJson", void 0);
__decorate([
    Property({ name: 'credential_ref_ids_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "credentialRefIdsJson", void 0);
__decorate([
    Property({ name: 'ga4_measurement_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "ga4MeasurementId", void 0);
__decorate([
    Property({ name: 'ga4_api_secret', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "ga4ApiSecret", void 0);
__decorate([
    Property({ name: 'posthog_api_key', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "posthogApiKey", void 0);
__decorate([
    Property({ name: 'posthog_region', type: 'text', default: 'eu' }),
    __metadata("design:type", String)
], MarketingAnalyticsUtmConfig.prototype, "posthogRegion", void 0);
__decorate([
    Property({ name: 'posthog_host', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "posthogHost", void 0);
__decorate([
    Property({ name: 'ga4_secret_mask', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "ga4SecretMask", void 0);
__decorate([
    Property({ name: 'posthog_key_mask', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingAnalyticsUtmConfig.prototype, "posthogKeyMask", void 0);
__decorate([
    Property({ name: 'ga4_sent_24h', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingAnalyticsUtmConfig.prototype, "ga4Sent24h", void 0);
__decorate([
    Property({ name: 'posthog_sent_24h', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingAnalyticsUtmConfig.prototype, "posthogSent24h", void 0);
__decorate([
    Property({ name: 'ga4_errors_24h', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingAnalyticsUtmConfig.prototype, "ga4Errors24h", void 0);
__decorate([
    Property({ name: 'posthog_errors_24h', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingAnalyticsUtmConfig.prototype, "posthogErrors24h", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_207 = typeof Date !== "undefined" && Date) === "function" ? _207 : Object)
], MarketingAnalyticsUtmConfig.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_208 = typeof Date !== "undefined" && Date) === "function" ? _208 : Object)
], MarketingAnalyticsUtmConfig.prototype, "updatedAt", void 0);
MarketingAnalyticsUtmConfig = __decorate([
    Entity({ tableName: 'marketing_analytics_utm_configs' }),
    Index({ name: 'marketing_analytics_utm_configs_scope_idx', properties: ['tenantId', 'organizationId'] })
], MarketingAnalyticsUtmConfig);
export { MarketingAnalyticsUtmConfig };
let MarketingEcosystemDelivery = class MarketingEcosystemDelivery {
    constructor() {
        this.attempts = 1;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingEcosystemDelivery.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEcosystemDelivery.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEcosystemDelivery.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'connector_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEcosystemDelivery.prototype, "connectorId", void 0);
__decorate([
    Property({ name: 'event_key', type: 'text' }),
    __metadata("design:type", String)
], MarketingEcosystemDelivery.prototype, "eventKey", void 0);
__decorate([
    Property({ name: 'event_label', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemDelivery.prototype, "eventLabel", void 0);
__decorate([
    Property({ name: 'target_host', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemDelivery.prototype, "targetHost", void 0);
__decorate([
    Property({ name: 'http_status', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemDelivery.prototype, "httpStatus", void 0);
__decorate([
    Property({ name: 'duration_ms', type: 'int', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemDelivery.prototype, "durationMs", void 0);
__decorate([
    Property({ type: 'int', default: 1 }),
    __metadata("design:type", Number)
], MarketingEcosystemDelivery.prototype, "attempts", void 0);
__decorate([
    Property({ name: 'signature_preview', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemDelivery.prototype, "signaturePreview", void 0);
__decorate([
    Property({ name: 'response_body', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemDelivery.prototype, "responseBody", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEcosystemDelivery.prototype, "error", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_209 = typeof Date !== "undefined" && Date) === "function" ? _209 : Object)
], MarketingEcosystemDelivery.prototype, "createdAt", void 0);
MarketingEcosystemDelivery = __decorate([
    Entity({ tableName: 'marketing_ecosystem_deliveries' }),
    Index({ name: 'marketing_ecosystem_deliveries_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
], MarketingEcosystemDelivery);
export { MarketingEcosystemDelivery };
let MarketingSdkExtensionOverride = class MarketingSdkExtensionOverride {
    constructor() {
        this.enabled = true;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSdkExtensionOverride.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSdkExtensionOverride.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSdkExtensionOverride.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'extension_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingSdkExtensionOverride.prototype, "extensionId", void 0);
__decorate([
    Property({ type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingSdkExtensionOverride.prototype, "enabled", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_210 = typeof Date !== "undefined" && Date) === "function" ? _210 : Object)
], MarketingSdkExtensionOverride.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_211 = typeof Date !== "undefined" && Date) === "function" ? _211 : Object)
], MarketingSdkExtensionOverride.prototype, "updatedAt", void 0);
MarketingSdkExtensionOverride = __decorate([
    Entity({ tableName: 'marketing_sdk_extension_overrides' }),
    Unique({ name: 'marketing_sdk_extension_overrides_key_uq', properties: ['tenantId', 'organizationId', 'extensionId'] })
], MarketingSdkExtensionOverride);
export { MarketingSdkExtensionOverride };
let MarketingIdempotencyKey = class MarketingIdempotencyKey {
    constructor() {
        this.blockedCount = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingIdempotencyKey.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingIdempotencyKey.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingIdempotencyKey.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'idempotency_key', type: 'text' }),
    __metadata("design:type", String)
], MarketingIdempotencyKey.prototype, "idempotencyKey", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingIdempotencyKey.prototype, "kind", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingIdempotencyKey.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'run_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingIdempotencyKey.prototype, "runId", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingIdempotencyKey.prototype, "stepId", void 0);
__decorate([
    Property({ name: 'subject_entity_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingIdempotencyKey.prototype, "subjectEntityId", void 0);
__decorate([
    Property({ name: 'blocked_count', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], MarketingIdempotencyKey.prototype, "blockedCount", void 0);
__decorate([
    Property({ name: 'last_blocked_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingIdempotencyKey.prototype, "lastBlockedAt", void 0);
__decorate([
    Property({ name: 'last_block_reason', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingIdempotencyKey.prototype, "lastBlockReason", void 0);
__decorate([
    Property({ name: 'expires_at', type: Date }),
    __metadata("design:type", typeof (_213 = typeof Date !== "undefined" && Date) === "function" ? _213 : Object)
], MarketingIdempotencyKey.prototype, "expiresAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_214 = typeof Date !== "undefined" && Date) === "function" ? _214 : Object)
], MarketingIdempotencyKey.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_215 = typeof Date !== "undefined" && Date) === "function" ? _215 : Object)
], MarketingIdempotencyKey.prototype, "updatedAt", void 0);
MarketingIdempotencyKey = __decorate([
    Entity({ tableName: 'marketing_idempotency_keys' }),
    Unique({ name: 'marketing_idempotency_keys_scope_key_uq', properties: ['tenantId', 'organizationId', 'idempotencyKey'] }),
    Index({ name: 'marketing_idempotency_keys_expires_idx', properties: ['tenantId', 'organizationId', 'expiresAt'] })
], MarketingIdempotencyKey);
export { MarketingIdempotencyKey };
let MarketingEspWebhookLog = class MarketingEspWebhookLog {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingEspWebhookLog.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEspWebhookLog.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingEspWebhookLog.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingEspWebhookLog.prototype, "provider", void 0);
__decorate([
    Property({ name: 'hmac_status', type: 'text' }),
    __metadata("design:type", String)
], MarketingEspWebhookLog.prototype, "hmacStatus", void 0);
__decorate([
    Property({ name: 'resolved_brand_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingEspWebhookLog.prototype, "resolvedBrandId", void 0);
__decorate([
    Property({ name: 'event_type', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEspWebhookLog.prototype, "eventType", void 0);
__decorate([
    Property({ name: 'http_status', type: 'integer' }),
    __metadata("design:type", Number)
], MarketingEspWebhookLog.prototype, "httpStatus", void 0);
__decorate([
    Property({ name: 'raw_error_code', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingEspWebhookLog.prototype, "rawErrorCode", void 0);
__decorate([
    Property({ name: 'redacted_payload', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingEspWebhookLog.prototype, "redactedPayload", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_217 = typeof Date !== "undefined" && Date) === "function" ? _217 : Object)
], MarketingEspWebhookLog.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_218 = typeof Date !== "undefined" && Date) === "function" ? _218 : Object)
], MarketingEspWebhookLog.prototype, "updatedAt", void 0);
MarketingEspWebhookLog = __decorate([
    Entity({ tableName: 'marketing_esp_webhook_logs' }),
    Index({ name: 'marketing_esp_webhook_logs_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
], MarketingEspWebhookLog);
export { MarketingEspWebhookLog };
let MarketingTemplateRevision = class MarketingTemplateRevision {
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingTemplateRevision.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingTemplateRevision.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingTemplateRevision.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'template_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingTemplateRevision.prototype, "templateId", void 0);
__decorate([
    Property({ name: 'template_kind', type: 'text' }),
    __metadata("design:type", String)
], MarketingTemplateRevision.prototype, "templateKind", void 0);
__decorate([
    Property({ name: 'version_number', type: 'integer' }),
    __metadata("design:type", Number)
], MarketingTemplateRevision.prototype, "versionNumber", void 0);
__decorate([
    Property({ name: 'snapshot_json', type: 'jsonb' }),
    __metadata("design:type", typeof (_219 = typeof Record !== "undefined" && Record) === "function" ? _219 : Object)
], MarketingTemplateRevision.prototype, "snapshotJson", void 0);
__decorate([
    Property({ name: 'change_summary', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingTemplateRevision.prototype, "changeSummary", void 0);
__decorate([
    Property({ name: 'created_by', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingTemplateRevision.prototype, "createdBy", void 0);
__decorate([
    Property({ name: 'restored_from_version', type: 'integer', nullable: true }),
    __metadata("design:type", Object)
], MarketingTemplateRevision.prototype, "restoredFromVersion", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_220 = typeof Date !== "undefined" && Date) === "function" ? _220 : Object)
], MarketingTemplateRevision.prototype, "createdAt", void 0);
MarketingTemplateRevision = __decorate([
    Entity({ tableName: 'marketing_template_revisions' }),
    Unique({ name: 'marketing_template_revisions_version_uq', properties: ['tenantId', 'organizationId', 'templateKind', 'templateId', 'versionNumber'] }),
    Index({ name: 'marketing_template_revisions_template_idx', properties: ['tenantId', 'organizationId', 'templateId'] })
], MarketingTemplateRevision);
export { MarketingTemplateRevision };
let MarketingMigrationRun = class MarketingMigrationRun {
    constructor() {
        this.connectionMode = 'upload';
        this.status = 'draft';
        this.includeContacts = true;
        this.includeLists = true;
        this.includeTemplates = true;
        this.conflictPolicy = 'merge_empty';
        this.missingConsentPolicy = 'unrecorded';
        this.stopRequested = false;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingMigrationRun.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMigrationRun.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMigrationRun.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingMigrationRun.prototype, "provider", void 0);
__decorate([
    Property({ name: 'connection_mode', type: 'text' }),
    __metadata("design:type", String)
], MarketingMigrationRun.prototype, "connectionMode", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingMigrationRun.prototype, "status", void 0);
__decorate([
    Property({ name: 'source_connection_ref', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "sourceConnectionRef", void 0);
__decorate([
    Property({ name: 'raw_archive_storage_key', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "rawArchiveStorageKey", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'created_by_user_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "createdByUserId", void 0);
__decorate([
    Property({ name: 'include_contacts', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingMigrationRun.prototype, "includeContacts", void 0);
__decorate([
    Property({ name: 'include_lists', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingMigrationRun.prototype, "includeLists", void 0);
__decorate([
    Property({ name: 'include_templates', type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], MarketingMigrationRun.prototype, "includeTemplates", void 0);
__decorate([
    Property({ name: 'conflict_policy', type: 'text' }),
    __metadata("design:type", String)
], MarketingMigrationRun.prototype, "conflictPolicy", void 0);
__decorate([
    Property({ name: 'missing_consent_policy', type: 'text' }),
    __metadata("design:type", String)
], MarketingMigrationRun.prototype, "missingConsentPolicy", void 0);
__decorate([
    Property({ name: 'stop_requested', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingMigrationRun.prototype, "stopRequested", void 0);
__decorate([
    Property({ name: 'progress_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "progressJson", void 0);
__decorate([
    Property({ name: 'summary_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "summaryJson", void 0);
__decorate([
    Property({ name: 'completed_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "completedAt", void 0);
__decorate([
    Property({ name: 'rolled_back_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "rolledBackAt", void 0);
__decorate([
    Property({ name: 'credentials_erased_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "credentialsErasedAt", void 0);
__decorate([
    Property({ name: 'archive_deleted_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationRun.prototype, "archiveDeletedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_227 = typeof Date !== "undefined" && Date) === "function" ? _227 : Object)
], MarketingMigrationRun.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_228 = typeof Date !== "undefined" && Date) === "function" ? _228 : Object)
], MarketingMigrationRun.prototype, "updatedAt", void 0);
MarketingMigrationRun = __decorate([
    Entity({ tableName: 'marketing_migration_runs' }),
    Index({ name: 'marketing_migration_runs_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
], MarketingMigrationRun);
export { MarketingMigrationRun };
let MarketingMigrationItem = class MarketingMigrationItem {
    constructor() {
        this.status = 'pending';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingMigrationItem.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMigrationItem.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMigrationItem.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'migration_run_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingMigrationItem.prototype, "migrationRunId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingMigrationItem.prototype, "phase", void 0);
__decorate([
    Property({ name: 'source_email', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "sourceEmail", void 0);
__decorate([
    Property({ name: 'source_phone', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "sourcePhone", void 0);
__decorate([
    Property({ name: 'email_hash', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "emailHash", void 0);
__decorate([
    Property({ name: 'phone_hash', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "phoneHash", void 0);
__decorate([
    Property({ name: 'raw_source_payload', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "rawSourcePayload", void 0);
__decorate([
    Property({ name: 'person_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "personId", void 0);
__decorate([
    Property({ name: 'created_record_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "createdRecordId", void 0);
__decorate([
    Property({ name: 'conflict_kind', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "conflictKind", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "decision", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingMigrationItem.prototype, "status", void 0);
__decorate([
    Property({ name: 'error_code', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingMigrationItem.prototype, "errorCode", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_230 = typeof Date !== "undefined" && Date) === "function" ? _230 : Object)
], MarketingMigrationItem.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_231 = typeof Date !== "undefined" && Date) === "function" ? _231 : Object)
], MarketingMigrationItem.prototype, "updatedAt", void 0);
MarketingMigrationItem = __decorate([
    Entity({ tableName: 'marketing_migration_items' }),
    Index({ name: 'marketing_migration_items_run_idx', properties: ['tenantId', 'organizationId', 'migrationRunId'] }),
    Index({ name: 'marketing_migration_items_email_hash_idx', properties: ['tenantId', 'organizationId', 'emailHash'] })
], MarketingMigrationItem);
export { MarketingMigrationItem };
let MarketingJourneyVersion = class MarketingJourneyVersion {
    constructor() {
        this.status = 'draft';
        this.canaryPercent = 0;
        this.shadowEnabled = false;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingJourneyVersion.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingJourneyVersion.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingJourneyVersion.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingJourneyVersion.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'version_number', type: 'integer' }),
    __metadata("design:type", Number)
], MarketingJourneyVersion.prototype, "versionNumber", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingJourneyVersion.prototype, "status", void 0);
__decorate([
    Property({ name: 'canary_percent', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], MarketingJourneyVersion.prototype, "canaryPercent", void 0);
__decorate([
    Property({ name: 'shadow_enabled', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], MarketingJourneyVersion.prototype, "shadowEnabled", void 0);
__decorate([
    Property({ name: 'definition_json', type: 'jsonb' }),
    __metadata("design:type", typeof (_232 = typeof Record !== "undefined" && Record) === "function" ? _232 : Object)
], MarketingJourneyVersion.prototype, "definitionJson", void 0);
__decorate([
    Property({ name: 'change_summary', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingJourneyVersion.prototype, "changeSummary", void 0);
__decorate([
    Property({ name: 'created_by', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingJourneyVersion.prototype, "createdBy", void 0);
__decorate([
    Property({ name: 'published_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingJourneyVersion.prototype, "publishedAt", void 0);
__decorate([
    Property({ name: 'archived_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingJourneyVersion.prototype, "archivedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_235 = typeof Date !== "undefined" && Date) === "function" ? _235 : Object)
], MarketingJourneyVersion.prototype, "createdAt", void 0);
MarketingJourneyVersion = __decorate([
    Entity({ tableName: 'marketing_journey_versions' }),
    Unique({ name: 'marketing_journey_versions_number_uq', properties: ['tenantId', 'organizationId', 'campaignId', 'versionNumber'] }),
    Index({ name: 'marketing_journey_versions_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId'] })
], MarketingJourneyVersion);
export { MarketingJourneyVersion };
let MarketingShadowRunEntry = class MarketingShadowRunEntry {
    constructor() {
        this.decision = 'would_send';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingShadowRunEntry.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingShadowRunEntry.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingShadowRunEntry.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'campaign_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingShadowRunEntry.prototype, "campaignId", void 0);
__decorate([
    Property({ name: 'journey_version_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "journeyVersionId", void 0);
__decorate([
    Property({ name: 'person_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "personId", void 0);
__decorate([
    Property({ name: 'recipient_email', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "recipientEmail", void 0);
__decorate([
    Property({ name: 'email_hash', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "emailHash", void 0);
__decorate([
    Property({ name: 'step_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "stepId", void 0);
__decorate([
    Property({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "channel", void 0);
__decorate([
    Property({ name: 'planned_send_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "plannedSendAt", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingShadowRunEntry.prototype, "decision", void 0);
__decorate([
    Property({ name: 'reason_code', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "reasonCode", void 0);
__decorate([
    Property({ name: 'rendered_preview_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingShadowRunEntry.prototype, "renderedPreviewJson", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_238 = typeof Date !== "undefined" && Date) === "function" ? _238 : Object)
], MarketingShadowRunEntry.prototype, "createdAt", void 0);
MarketingShadowRunEntry = __decorate([
    Entity({ tableName: 'marketing_shadow_run_entries' }),
    Index({ name: 'marketing_shadow_run_entries_campaign_idx', properties: ['tenantId', 'organizationId', 'campaignId', 'createdAt'] }),
    Index({ name: 'marketing_shadow_run_entries_email_hash_idx', properties: ['tenantId', 'organizationId', 'emailHash'] })
], MarketingShadowRunEntry);
export { MarketingShadowRunEntry };
let MarketingSenderPool = class MarketingSenderPool {
    constructor() {
        this.poolType = 'marketing';
        this.circuitStatus = 'ok';
        this.circuitMode = 'auto_pause';
        this.hardBounceThreshold = 0.05;
        this.complaintThreshold = 0.003;
        this.windowMinutes = 15;
        this.minAttempts = 100;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSenderPool.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSenderPool.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSenderPool.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingSenderPool.prototype, "name", void 0);
__decorate([
    Property({ name: 'pool_type', type: 'text' }),
    __metadata("design:type", String)
], MarketingSenderPool.prototype, "poolType", void 0);
__decorate([
    Property({ name: 'communication_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "communicationChannelId", void 0);
__decorate([
    Property({ name: 'fallback_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "fallbackChannelId", void 0);
__decorate([
    Property({ name: 'sales_channel_ids_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "salesChannelIdsJson", void 0);
__decorate([
    Property({ name: 'campaign_categories_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "campaignCategoriesJson", void 0);
__decorate([
    Property({ name: 'sending_domain', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "sendingDomain", void 0);
__decorate([
    Property({ name: 'bimi_status', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "bimiStatus", void 0);
__decorate([
    Property({ name: 'vmc_status', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "vmcStatus", void 0);
__decorate([
    Property({ name: 'vmc_expires_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "vmcExpiresAt", void 0);
__decorate([
    Property({ name: 'bimi_logo_svg', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "bimiLogoSvg", void 0);
__decorate([
    Property({ name: 'postmaster_credential_ref', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "postmasterCredentialRef", void 0);
__decorate([
    Property({ name: 'snds_credential_ref', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "sndsCredentialRef", void 0);
__decorate([
    Property({ name: 'postmaster_reputation', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "postmasterReputation", void 0);
__decorate([
    Property({ name: 'snds_status', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "sndsStatus", void 0);
__decorate([
    Property({ name: 'spam_rate_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "spamRateJson", void 0);
__decorate([
    Property({ name: 'reputation_synced_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "reputationSyncedAt", void 0);
__decorate([
    Property({ name: 'circuit_status', type: 'text' }),
    __metadata("design:type", String)
], MarketingSenderPool.prototype, "circuitStatus", void 0);
__decorate([
    Property({ name: 'circuit_mode', type: 'text' }),
    __metadata("design:type", String)
], MarketingSenderPool.prototype, "circuitMode", void 0);
__decorate([
    Property({ name: 'hard_bounce_threshold', type: 'float', default: 0.05 }),
    __metadata("design:type", Number)
], MarketingSenderPool.prototype, "hardBounceThreshold", void 0);
__decorate([
    Property({ name: 'complaint_threshold', type: 'float', default: 0.003 }),
    __metadata("design:type", Number)
], MarketingSenderPool.prototype, "complaintThreshold", void 0);
__decorate([
    Property({ name: 'window_minutes', type: 'integer', default: 15 }),
    __metadata("design:type", Number)
], MarketingSenderPool.prototype, "windowMinutes", void 0);
__decorate([
    Property({ name: 'min_attempts', type: 'integer', default: 100 }),
    __metadata("design:type", Number)
], MarketingSenderPool.prototype, "minAttempts", void 0);
__decorate([
    Property({ name: 'soft_resume_until', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "softResumeUntil", void 0);
__decorate([
    Property({ name: 'tripped_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingSenderPool.prototype, "trippedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_244 = typeof Date !== "undefined" && Date) === "function" ? _244 : Object)
], MarketingSenderPool.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_245 = typeof Date !== "undefined" && Date) === "function" ? _245 : Object)
], MarketingSenderPool.prototype, "updatedAt", void 0);
MarketingSenderPool = __decorate([
    Entity({ tableName: 'marketing_sender_pools' }),
    Index({ name: 'marketing_sender_pools_scope_idx', properties: ['tenantId', 'organizationId'] })
], MarketingSenderPool);
export { MarketingSenderPool };
let MarketingCircuitBreakerEvent = class MarketingCircuitBreakerEvent {
    constructor() {
        this.eventKind = 'tripped';
        this.hardBounceRate = 0;
        this.complaintRate = 0;
        this.attempts = 0;
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingCircuitBreakerEvent.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCircuitBreakerEvent.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCircuitBreakerEvent.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sender_pool_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingCircuitBreakerEvent.prototype, "senderPoolId", void 0);
__decorate([
    Property({ name: 'event_kind', type: 'text' }),
    __metadata("design:type", String)
], MarketingCircuitBreakerEvent.prototype, "eventKind", void 0);
__decorate([
    Property({ name: 'hard_bounce_rate', type: 'float', default: 0 }),
    __metadata("design:type", Number)
], MarketingCircuitBreakerEvent.prototype, "hardBounceRate", void 0);
__decorate([
    Property({ name: 'complaint_rate', type: 'float', default: 0 }),
    __metadata("design:type", Number)
], MarketingCircuitBreakerEvent.prototype, "complaintRate", void 0);
__decorate([
    Property({ type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], MarketingCircuitBreakerEvent.prototype, "attempts", void 0);
__decorate([
    Property({ name: 'sample_error_summary', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCircuitBreakerEvent.prototype, "sampleErrorSummary", void 0);
__decorate([
    Property({ name: 'top_triggers_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingCircuitBreakerEvent.prototype, "topTriggersJson", void 0);
__decorate([
    Property({ name: 'paused_campaign_ids_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingCircuitBreakerEvent.prototype, "pausedCampaignIdsJson", void 0);
__decorate([
    Property({ name: 'operator_note', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingCircuitBreakerEvent.prototype, "operatorNote", void 0);
__decorate([
    Property({ name: 'created_by', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingCircuitBreakerEvent.prototype, "createdBy", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_247 = typeof Date !== "undefined" && Date) === "function" ? _247 : Object)
], MarketingCircuitBreakerEvent.prototype, "createdAt", void 0);
MarketingCircuitBreakerEvent = __decorate([
    Entity({ tableName: 'marketing_circuit_breaker_events' }),
    Index({ name: 'marketing_circuit_breaker_events_pool_idx', properties: ['tenantId', 'organizationId', 'senderPoolId', 'createdAt'] })
], MarketingCircuitBreakerEvent);
export { MarketingCircuitBreakerEvent };
let MarketingPlaybookInstall = class MarketingPlaybookInstall {
    constructor() {
        this.playbookVersion = '1.0.0';
        this.sourceKind = 'catalog';
        this.status = 'installed';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingPlaybookInstall.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPlaybookInstall.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPlaybookInstall.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'playbook_id', type: 'text' }),
    __metadata("design:type", String)
], MarketingPlaybookInstall.prototype, "playbookId", void 0);
__decorate([
    Property({ name: 'playbook_version', type: 'text' }),
    __metadata("design:type", String)
], MarketingPlaybookInstall.prototype, "playbookVersion", void 0);
__decorate([
    Property({ name: 'source_kind', type: 'text' }),
    __metadata("design:type", String)
], MarketingPlaybookInstall.prototype, "sourceKind", void 0);
__decorate([
    Property({ name: 'status', type: 'text' }),
    __metadata("design:type", String)
], MarketingPlaybookInstall.prototype, "status", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingPlaybookInstall.prototype, "salesChannelId", void 0);
__decorate([
    Property({ name: 'installed_by_user_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingPlaybookInstall.prototype, "installedByUserId", void 0);
__decorate([
    Property({ name: 'artifact_manifest_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingPlaybookInstall.prototype, "artifactManifestJson", void 0);
__decorate([
    Property({ name: 'internal_manifest_checksum', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPlaybookInstall.prototype, "internalManifestChecksum", void 0);
__decorate([
    Property({ name: 'uninstalled_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingPlaybookInstall.prototype, "uninstalledAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_250 = typeof Date !== "undefined" && Date) === "function" ? _250 : Object)
], MarketingPlaybookInstall.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_251 = typeof Date !== "undefined" && Date) === "function" ? _251 : Object)
], MarketingPlaybookInstall.prototype, "updatedAt", void 0);
MarketingPlaybookInstall = __decorate([
    Entity({ tableName: 'marketing_playbook_installs' }),
    Index({ name: 'marketing_playbook_installs_scope_idx', properties: ['tenantId', 'organizationId', 'createdAt'] })
], MarketingPlaybookInstall);
export { MarketingPlaybookInstall };
let MarketingPushSubscription = class MarketingPushSubscription {
    constructor() {
        this.channelStatus = 'active';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'customer_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "customerId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "endpoint", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "p256dh", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "auth", void 0);
__decorate([
    Property({ name: 'subscription_raw_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "subscriptionRawJson", void 0);
__decorate([
    Property({ name: 'contact_email', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "contactEmail", void 0);
__decorate([
    Property({ name: 'email_hash', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "emailHash", void 0);
__decorate([
    Property({ name: 'endpoint_hash', type: 'text' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "endpointHash", void 0);
__decorate([
    Property({ name: 'channel_status', type: 'text' }),
    __metadata("design:type", String)
], MarketingPushSubscription.prototype, "channelStatus", void 0);
__decorate([
    Property({ name: 'user_agent_family', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "userAgentFamily", void 0);
__decorate([
    Property({ name: 'browser_family', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "browserFamily", void 0);
__decorate([
    Property({ name: 'device_class', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "deviceClass", void 0);
__decorate([
    Property({ name: 'opted_in_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "optedInAt", void 0);
__decorate([
    Property({ name: 'last_seen_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "lastSeenAt", void 0);
__decorate([
    Property({ name: 'pruned_at', type: Date, nullable: true }),
    __metadata("design:type", Object)
], MarketingPushSubscription.prototype, "prunedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_256 = typeof Date !== "undefined" && Date) === "function" ? _256 : Object)
], MarketingPushSubscription.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_257 = typeof Date !== "undefined" && Date) === "function" ? _257 : Object)
], MarketingPushSubscription.prototype, "updatedAt", void 0);
MarketingPushSubscription = __decorate([
    Entity({ tableName: 'marketing_push_subscriptions' }),
    Index({ name: 'marketing_push_subscriptions_scope_idx', properties: ['tenantId', 'organizationId', 'customerId'] }),
    Index({ name: 'marketing_push_subscriptions_endpoint_hash_idx', properties: ['tenantId', 'organizationId', 'endpointHash'] })
], MarketingPushSubscription);
export { MarketingPushSubscription };
let MarketingWhatsappTemplate = class MarketingWhatsappTemplate {
    constructor() {
        this.language = 'en';
        this.category = 'utility';
        this.status = 'pending';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingWhatsappTemplate.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingWhatsappTemplate.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingWhatsappTemplate.prototype, "organizationId", void 0);
__decorate([
    Property({ name: 'sales_channel_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], MarketingWhatsappTemplate.prototype, "salesChannelId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingWhatsappTemplate.prototype, "name", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingWhatsappTemplate.prototype, "language", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingWhatsappTemplate.prototype, "category", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingWhatsappTemplate.prototype, "status", void 0);
__decorate([
    Property({ name: 'rejection_reason', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingWhatsappTemplate.prototype, "rejectionReason", void 0);
__decorate([
    Property({ name: 'body_preview', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingWhatsappTemplate.prototype, "bodyPreview", void 0);
__decorate([
    Property({ name: 'parameter_labels_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingWhatsappTemplate.prototype, "parameterLabelsJson", void 0);
__decorate([
    Property({ name: 'meta_waba_internal_ref', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingWhatsappTemplate.prototype, "metaWabaInternalRef", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_258 = typeof Date !== "undefined" && Date) === "function" ? _258 : Object)
], MarketingWhatsappTemplate.prototype, "createdAt", void 0);
__decorate([
    Property({ name: 'updated_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date(), onUpdate: () => new Date() }),
    __metadata("design:type", typeof (_259 = typeof Date !== "undefined" && Date) === "function" ? _259 : Object)
], MarketingWhatsappTemplate.prototype, "updatedAt", void 0);
MarketingWhatsappTemplate = __decorate([
    Entity({ tableName: 'marketing_whatsapp_templates' }),
    Index({ name: 'marketing_whatsapp_templates_scope_idx', properties: ['tenantId', 'organizationId', 'name'] })
], MarketingWhatsappTemplate);
export { MarketingWhatsappTemplate };
let MarketingSlaSnapshot = class MarketingSlaSnapshot {
    constructor() {
        this.channel = 'all';
        this.p50Ms = 0;
        this.p95Ms = 0;
        this.p99Ms = 0;
        this.waiting = 0;
        this.active = 0;
        this.delayed = 0;
        this.headroomPercent = 100;
        this.aimdState = 'nominal';
        this.aimdRatePercent = 100;
        this.lostMessages = 0;
        this.queueMode = 'local';
    }
};
__decorate([
    PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' }),
    __metadata("design:type", String)
], MarketingSlaSnapshot.prototype, "id", void 0);
__decorate([
    Property({ name: 'tenant_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSlaSnapshot.prototype, "tenantId", void 0);
__decorate([
    Property({ name: 'organization_id', type: 'uuid' }),
    __metadata("design:type", String)
], MarketingSlaSnapshot.prototype, "organizationId", void 0);
__decorate([
    Property({ type: 'text' }),
    __metadata("design:type", String)
], MarketingSlaSnapshot.prototype, "channel", void 0);
__decorate([
    Property({ name: 'p50_ms', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "p50Ms", void 0);
__decorate([
    Property({ name: 'p95_ms', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "p95Ms", void 0);
__decorate([
    Property({ name: 'p99_ms', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "p99Ms", void 0);
__decorate([
    Property({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "waiting", void 0);
__decorate([
    Property({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "active", void 0);
__decorate([
    Property({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "delayed", void 0);
__decorate([
    Property({ name: 'headroom_percent', type: 'int', default: 100 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "headroomPercent", void 0);
__decorate([
    Property({ name: 'aimd_state', type: 'text' }),
    __metadata("design:type", String)
], MarketingSlaSnapshot.prototype, "aimdState", void 0);
__decorate([
    Property({ name: 'aimd_rate_percent', type: 'int', default: 100 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "aimdRatePercent", void 0);
__decorate([
    Property({ name: 'lost_messages', type: 'int', default: 0 }),
    __metadata("design:type", Number)
], MarketingSlaSnapshot.prototype, "lostMessages", void 0);
__decorate([
    Property({ name: 'queue_mode', type: 'text' }),
    __metadata("design:type", String)
], MarketingSlaSnapshot.prototype, "queueMode", void 0);
__decorate([
    Property({ name: 'metrics_json', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], MarketingSlaSnapshot.prototype, "metricsJson", void 0);
__decorate([
    Property({ name: 'worker_host_internal', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], MarketingSlaSnapshot.prototype, "workerHostInternal", void 0);
__decorate([
    Property({ name: 'captured_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_261 = typeof Date !== "undefined" && Date) === "function" ? _261 : Object)
], MarketingSlaSnapshot.prototype, "capturedAt", void 0);
__decorate([
    Property({ name: 'created_at', type: Date, defaultRaw: 'now()', onCreate: () => new Date() }),
    __metadata("design:type", typeof (_262 = typeof Date !== "undefined" && Date) === "function" ? _262 : Object)
], MarketingSlaSnapshot.prototype, "createdAt", void 0);
MarketingSlaSnapshot = __decorate([
    Entity({ tableName: 'marketing_sla_snapshots' }),
    Index({ name: 'marketing_sla_snapshots_scope_idx', properties: ['tenantId', 'organizationId', 'capturedAt'] })
], MarketingSlaSnapshot);
export { MarketingSlaSnapshot };
