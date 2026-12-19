/**
 * Zero-party quiz mapping and recommendation matching. Pure.
 *
 * CRM writes happen only after email capture and consent. Anonymous completions
 * still produce SKU recommendations.
 */
export type CustomFieldKind = 'text' | 'multiline' | 'integer' | 'float' | 'boolean' | 'select' | 'currency' | 'relation' | 'attachment' | 'dictionary' | 'phone' | 'date' | 'datetime';
export type QuizQuestionKind = 'single' | 'multi' | 'text' | 'number' | 'boolean' | 'scale';
export type FieldMapping = {
    questionKey: string;
    questionKind: QuizQuestionKind;
    customFieldKey: string;
    customFieldKind: CustomFieldKind;
    optionMap?: Record<string, string>;
    asTag?: boolean;
};
const KIND_COMPAT: Record<QuizQuestionKind, CustomFieldKind[]> = {
    single: ['select', 'text', 'dictionary'],
    multi: ['select', 'text', 'dictionary'],
    text: ['text', 'multiline'],
    number: ['integer', 'float', 'currency'],
    boolean: ['boolean'],
    scale: ['integer', 'float'],
};
export function mappingTypeError(mapping: FieldMapping): string | null {
    const allowed = KIND_COMPAT[mapping.questionKind] ?? [];
    if (!allowed.includes(mapping.customFieldKind)) {
        return `question ${mapping.questionKey} cannot write ${mapping.customFieldKind}`;
    }
    return null;
}
export function mapAnswersToCustomFields(answers: Record<string, unknown>, mappings: FieldMapping[]): {
    values: Record<string, unknown>;
    tags: string[];
    errors: string[];
} {
    const values: Record<string, unknown> = {};
    const tags: string[] = [];
    const errors: string[] = [];
    for (const mapping of mappings) {
        const typeError = mappingTypeError(mapping);
        if (typeError) {
            errors.push(typeError);
            continue;
        }
        const raw = answers[mapping.questionKey];
        if (raw === undefined || raw === null || raw === '')
            continue;
        values[mapping.customFieldKey] = mapValue(raw, mapping);
        if (mapping.asTag) {
            const list = Array.isArray(raw) ? raw : [raw];
            for (const item of list)
                tags.push(String(item));
        }
    }
    return { values, tags, errors };
}
function mapValue(raw: unknown, mapping: FieldMapping): unknown {
    if (mapping.optionMap && typeof raw === 'string' && mapping.optionMap[raw])
        return mapping.optionMap[raw];
    if (mapping.optionMap && Array.isArray(raw)) {
        return raw.map((item) => mapping.optionMap?.[String(item)] ?? item);
    }
    return raw;
}
export function shouldWriteCrm(input: {
    email?: string | null;
    consent: boolean;
}): boolean {
    return Boolean(input.email && input.email.includes('@') && input.consent);
}
export type RecommendationRule = {
    id: string;
    priority: number;
    questionKey: string;
    operator: 'eq' | 'contains';
    value: string;
    skus: string[];
    headline?: string;
};
export function matchRecommendationRules(answers: Record<string, unknown>, rules: RecommendationRule[]): RecommendationRule | null {
    const ordered = [...rules].sort((a, b) => a.priority - b.priority);
    for (const rule of ordered) {
        const answer = answers[rule.questionKey];
        if (rule.operator === 'eq' && String(answer ?? '') === rule.value)
            return rule;
        if (rule.operator === 'contains') {
            const list = Array.isArray(answer) ? answer.map(String) : [String(answer ?? '')];
            if (list.includes(rule.value))
                return rule;
        }
    }
    return null;
}
export function filterAvailableSkus(skus: string[], availability: Record<string, {
    available: boolean;
}>): string[] {
    return skus.filter((sku) => availability[sku]?.available !== false);
}
export type QuizQuestionOption = {
    value: string;
    label: string;
};
export type QuizQuestion = {
    key: string;
    prompt: string;
    kind: QuizQuestionKind;
    options: QuizQuestionOption[];
};
export type DisplayConfig = {
    delaySeconds?: number;
    scrollPercent?: number;
    exitIntent?: boolean;
    capDays?: number;
    hideCheckout?: boolean;
    hideCart?: boolean;
    hideLoggedInMapped?: boolean;
    pathRules?: Array<{
        mode: 'contains' | 'starts' | 'exclude';
        value: string;
    }>;
    questions?: QuizQuestion[];
    doubleOptInEnabled?: boolean;
};
export function pathAllowed(pathname: string, config: DisplayConfig): boolean {
    if (config.hideCheckout !== false && pathname.startsWith('/checkout'))
        return false;
    if (config.hideCart !== false && (pathname === '/cart' || pathname.startsWith('/cart/')))
        return false;
    for (const rule of config.pathRules ?? []) {
        if (rule.mode === 'exclude' && pathname.includes(rule.value))
            return false;
    }
    const includes = (config.pathRules ?? []).filter((rule) => rule.mode !== 'exclude');
    if (includes.length === 0)
        return true;
    return includes.some((rule) => (rule.mode === 'starts' ? pathname.startsWith(rule.value) : pathname.includes(rule.value)));
}
