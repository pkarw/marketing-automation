/**
 * Wait durations, in the units a person reads.
 *
 * The engine stores minutes and only minutes — `params.minutes` — because a wait is a number of
 * milliseconds on a queue and a second unit would be a second source of truth. The canvas is the
 * place that translates. `2880` is two days; printing the raw number is how an author thinks the
 * campaign is broken.
 */
export type DurationUnit = 'minutes' | 'hours' | 'days' | 'weeks';
const UNIT_MINUTES: Record<DurationUnit, number> = {
    weeks: 7 * 24 * 60,
    days: 24 * 60,
    hours: 60,
    minutes: 1,
};
const UNIT_ORDER: DurationUnit[] = ['weeks', 'days', 'hours', 'minutes'];
export function decomposeDuration(totalMinutes: number): Array<{
    unit: DurationUnit;
    value: number;
}> {
    if (!Number.isFinite(totalMinutes) || totalMinutes <= 0)
        return [{ unit: 'minutes', value: Math.max(0, Math.round(totalMinutes) || 0) }];
    let rest = Math.round(totalMinutes);
    const parts: Array<{
        unit: DurationUnit;
        value: number;
    }> = [];
    for (const unit of UNIT_ORDER) {
        const size = UNIT_MINUTES[unit];
        if (rest < size)
            continue;
        const value = Math.floor(rest / size);
        parts.push({ unit, value });
        rest -= value * size;
    }
    return parts.length > 0 ? parts : [{ unit: 'minutes', value: 0 }];
}
/**
 * The largest unit that divides the stored minutes with nothing left over.
 *
 * That is what the inspector selects on load: 2880 becomes 2 days, not 48 hours, and 90 stays
 * 90 minutes rather than 1 hour with a leftover the control cannot show.
 */
export function largestDividingUnit(totalMinutes: number): {
    unit: DurationUnit;
    value: number;
} {
    const whole = Number.isFinite(totalMinutes) ? Math.round(totalMinutes) : 0;
    for (const unit of UNIT_ORDER) {
        const size = UNIT_MINUTES[unit];
        if (whole > 0 && whole % size === 0)
            return { unit, value: whole / size };
    }
    return { unit: 'minutes', value: whole };
}
export function minutesFromUnit(value: number, unit: DurationUnit): number {
    if (!Number.isFinite(value))
        return 0;
    return Math.round(value) * UNIT_MINUTES[unit];
}
const ENGLISH: Record<DurationUnit, {
    one: string;
    other: string;
}> = {
    minutes: { one: 'min', other: 'min' },
    hours: { one: 'hour', other: 'hours' },
    days: { one: 'day', other: 'days' },
    weeks: { one: 'week', other: 'weeks' },
};
/**
 * `2880` → `2 days`, `3240` → `2 days 6 hours`, in the reader's language.
 *
 * Plural categories come from `Intl.PluralRules` so Polish `few`/`many` and Korean's single form
 * are the translator's problem, not a table of suffixes in this file.
 */
export function formatDuration(totalMinutes: number, locale: string, translate?: (key: string, fallback: string) => string): string {
    const parts = decomposeDuration(totalMinutes);
    let rules: Intl.PluralRules;
    try {
        rules = new Intl.PluralRules(locale || 'en');
    }
    catch {
        rules = new Intl.PluralRules('en');
    }
    return parts.map(({ unit, value }) => {
        const category = rules.select(value);
        const english = ENGLISH[unit][category === 'one' ? 'one' : 'other'];
        const key = `marketing_automation.duration.${unit}.${category}`;
        const word = translate ? translate(key, translate(`marketing_automation.duration.${unit}.other`, english)) : english;
        return `${value} ${word}`;
    }).join(' ');
}
