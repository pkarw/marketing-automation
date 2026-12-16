/** Splits a context for storage. Null rather than `{}` when there is no trigger, so the column stays empty. */
export function splitRunContext(context) {
    const { trigger, ...rest } = context;
    const isObject = !!trigger && typeof trigger === 'object' && !Array.isArray(trigger);
    const payload = isObject ? trigger : null;
    return {
        context: rest,
        triggerContext: payload && Object.keys(payload).length > 0 ? payload : null,
    };
}
/**
 * Puts the two halves back together for the engine.
 *
 * `trigger` is always present as an object, even when the column is empty: `interpolate` leaves an
 * unresolved placeholder verbatim, so a missing `trigger` would print `{{trigger.orderId}}` into somebody's
 * email rather than nothing.
 */
export function mergeRunContext(row) {
    return { ...row.context, trigger: row.triggerContext ?? {} };
}
