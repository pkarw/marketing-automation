export type ReentryPolicy = 'unlimited' | 'once' | 'cooldown';
export type BuiltInStepType = 'send_email' | 'wait' | 'add_tag' | 'add_points' | 'assign_owner' | 'split' | 'notify' | 'emit_signal' | 'issue_referral' | 'nps_survey';
export type StepChannel = 'email' | 'sms' | 'push' | null;
export type SplitVariant = {
    key: string;
    label?: string;
    weight: number;
    steps: CampaignStep[];
};
export type CampaignStep = {
    id: string;
    type: string;
    label?: string;
    params: Record<string, unknown>;
};
export type TriggerSpec = {
    kind: 'event';
    eventId: string;
    reentryAfterDays?: number | null;
} | {
    kind: 'schedule';
    scheduleValue: string;
    sweepSource: string;
    sweepParams?: Record<string, unknown> | null;
    reentryAfterDays?: number | null;
};
export type SendPolicy = {
    quietHoursStart?: number | null;
    quietHoursEnd?: number | null;
    timeZone?: string | null;
    maxMessagesPerDay?: number | null;
    maxMessagesPerWeek?: number | null;
    usePreferredSendHour?: boolean;
};
export type CampaignDefinition = {
    audience?: ConditionExpression | null;
    steps: CampaignStep[];
    reentryPolicy?: ReentryPolicy;
    reentryCooldownDays?: number | null;
    sendPolicy?: SendPolicy;
    layout?: Record<string, {
        x: number;
        y: number;
    }>;
};
export type ComparisonOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'not_in' | 'contains' | 'not_contains' | 'starts_with' | 'ends_with' | 'is_empty' | 'is_not_empty';
export type ConditionLeaf = {
    field: string;
    operator: ComparisonOperator;
    value?: unknown;
};
export type ConditionGroup = {
    combinator: 'AND' | 'OR';
    not?: boolean;
    rules: ConditionExpression[];
};
export type ConditionExpression = ConditionLeaf | ConditionGroup;
export type SubjectDocument = {
    customer: {
        id: string;
        email?: string | null;
        displayName?: string | null;
        createdAt?: string | null;
        birthMonthDay?: string | null;
    } | null;
    tags: string[];
    orders: {
        count: number;
        totalGross: number;
        lastPlacedAt?: string;
        daysSinceLast?: number;
        skus?: string[];
        categories?: string[];
        channels?: string[];
    };
    score: {
        points: number;
        tier?: string | null;
        tierRank: number;
    };
    survey: {
        nps?: number | null;
    };
    address?: {
        country?: string | null;
        city?: string | null;
        region?: string | null;
        postalCode?: string | null;
    };
    segments?: string[];
    trigger: Record<string, unknown>;
};
export type StepLogEntry = {
    stepId: string;
    stepType: string;
    status: 'executed' | 'skipped' | 'suppressed' | 'deferred' | 'waiting' | 'failed';
    reason?: string;
    at: string;
    resumeAt?: string;
    meta?: Record<string, unknown>;
};
export type GateDecision = {
    action: 'allow';
} | {
    action: 'drop';
    reason: string;
} | {
    action: 'defer';
    reason: string;
    resumeAt: Date;
};
export type JourneyRunOutcome = {
    status: 'completed';
    nextStepIndex: number;
    log: StepLogEntry[];
} | {
    status: 'waiting';
    /** Resume index: `index + 1` after a `wait` step, `index` after a send-gate deferral. */
    nextStepIndex: number;
    nextStepId: string | null;
    resumeAt: Date;
    reason: string;
    log: StepLogEntry[];
} | {
    status: 'failed';
    stepIndex: number;
    stepId: string;
    error: string;
    log: StepLogEntry[];
};
