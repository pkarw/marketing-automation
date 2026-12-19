/**
 * ISO-8601 durations for `@open-mercato/ui` DurationInput.
 *
 * The picker only enables composite mode for a single-unit ISO string (`PT48H`, `P7D`, `PT30M`).
 * Shorthand such as `48h` leaves `Use picker` disabled. Stored campaign params stay in minutes.
 */
const ISO_DURATION = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i;
const SHORTHAND = /^(\d+)\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days)$/i;
export function formatIsoDurationHours(hours: number): string {
    const whole = Number.isFinite(hours) ? Math.max(0, Math.round(hours)) : 0;
    return `PT${whole}H`;
}
export function formatIsoDurationDays(days: number): string {
    const whole = Number.isFinite(days) ? Math.max(0, Math.round(days)) : 0;
    return `P${whole}D`;
}
export function formatIsoDurationMinutes(minutes: number): string {
    const whole = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0;
    return `PT${whole}M`;
}
/**
 * Prefer the largest whole unit so DurationInput stays in picker mode:
 * 240 → PT4H, 90 → PT90M, 1440 → P1D.
 */
export function formatIsoDuration(totalMinutes: number): string {
    const whole = Number.isFinite(totalMinutes) ? Math.max(0, Math.round(totalMinutes)) : 0;
    if (whole > 0 && whole % (24 * 60) === 0)
        return formatIsoDurationDays(whole / (24 * 60));
    if (whole > 0 && whole % 60 === 0)
        return formatIsoDurationHours(whole / 60);
    return formatIsoDurationMinutes(whole);
}
export function parseDurationMinutes(value: string): number | null {
    const raw = value.trim();
    if (!raw)
        return null;
    const iso = ISO_DURATION.exec(raw);
    if (iso && (iso[1] || iso[2] || iso[3] || iso[4])) {
        const days = iso[1] ? Number(iso[1]) : 0;
        const hours = iso[2] ? Number(iso[2]) : 0;
        const minutes = iso[3] ? Number(iso[3]) : 0;
        const seconds = iso[4] ? Number(iso[4]) : 0;
        if (![days, hours, minutes, seconds].every((part) => Number.isFinite(part)))
            return null;
        return days * 24 * 60 + hours * 60 + minutes + Math.round(seconds / 60);
    }
    const shorthand = SHORTHAND.exec(raw);
    if (!shorthand)
        return null;
    const amount = Number(shorthand[1]);
    if (!Number.isFinite(amount))
        return null;
    const unit = shorthand[2].toLowerCase();
    if (unit.startsWith('d'))
        return amount * 24 * 60;
    if (unit.startsWith('h'))
        return amount * 60;
    return amount;
}
