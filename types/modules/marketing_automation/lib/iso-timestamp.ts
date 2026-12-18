/**
 * ISO timestamps from either a `Date` or a raw SQL string.
 *
 * `em.find` hydrates `timestamptz` into `Date`. `em.execute` does not: node-pg returns the text Postgres
 * sent, and calling `.toISOString()` on that string throws. A list that is empty never touches the value,
 * which is why the crash only appears once `total > 0`.
 */
export function toIso(value: Date | string | null | undefined): string | null {
    if (value == null || value === '')
        return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value.toISOString();
    }
    if (typeof value === 'string') {
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
    }
    return null;
}
