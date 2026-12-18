/**
 * An `IN` list of bound placeholders.
 *
 * `campaign_id = any(?)` with a JS array is not one bind. The raw executor expands the
 * array into extra quoted values and the statement becomes `any('id1', 'id2')`, which Postgres
 * rejects. One `?` per id keeps every value a parameter.
 */
export function sqlIn(column: string, ids: readonly string[]): {
    clause: string;
    params: string[];
} {
    if (ids.length === 0)
        return { clause: 'false', params: [] };
    return { clause: `${column} in (${ids.map(() => '?').join(', ')})`, params: [...ids] };
}
