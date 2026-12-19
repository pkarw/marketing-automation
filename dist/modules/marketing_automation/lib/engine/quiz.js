const KIND_COMPAT = {
    single: ['select', 'text', 'dictionary'],
    multi: ['select', 'text', 'dictionary'],
    text: ['text', 'multiline'],
    number: ['integer', 'float', 'currency'],
    boolean: ['boolean'],
    scale: ['integer', 'float'],
};
export function mappingTypeError(mapping) {
    const allowed = KIND_COMPAT[mapping.questionKind] ?? [];
    if (!allowed.includes(mapping.customFieldKind)) {
        return `question ${mapping.questionKey} cannot write ${mapping.customFieldKind}`;
    }
    return null;
}
export function mapAnswersToCustomFields(answers, mappings) {
    const values = {};
    const tags = [];
    const errors = [];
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
function mapValue(raw, mapping) {
    if (mapping.optionMap && typeof raw === 'string' && mapping.optionMap[raw])
        return mapping.optionMap[raw];
    if (mapping.optionMap && Array.isArray(raw)) {
        return raw.map((item) => mapping.optionMap?.[String(item)] ?? item);
    }
    return raw;
}
export function shouldWriteCrm(input) {
    return Boolean(input.email && input.email.includes('@') && input.consent);
}
export function matchRecommendationRules(answers, rules) {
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
export function filterAvailableSkus(skus, availability) {
    return skus.filter((sku) => availability[sku]?.available !== false);
}
export function pathAllowed(pathname, config) {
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
