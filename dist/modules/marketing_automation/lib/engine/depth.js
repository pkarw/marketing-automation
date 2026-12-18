/**
 * How deep a campaign tree may nest.
 *
 * Shared by the flattener, the canvas and save validation so a split inside an if/else inside a
 * wait is walked by every one of them, or by none. Raising it here is the one edit; the previous
 * cap of 5 lived as a private literal in each walker and a nested branch stopped existing for
 * whichever walker had not been told.
 *
 * Nine levels still truncate. The cap is a guard against a cyclic import, not an authoring limit
 * anybody reaches on purpose, and the test that nests nine splits depends on the walk stopping.
 */
export const MAX_LANE_DEPTH = 8;
export const IF_ELSE_STEP_TYPE = 'if_else';
export const WAIT_FOR_EVENT_STEP_TYPE = 'wait_for_event';
