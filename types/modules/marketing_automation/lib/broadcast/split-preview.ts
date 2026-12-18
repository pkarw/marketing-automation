import { isWithinQuietHours } from "../engine/gates.js";
export type AbSplitPreview = {
    sample: number;
    variantA: number;
    variantB: number;
    holdout: number;
};
/** How a sample percent divides a recipient count. The odd person stays on variant A. */
export function abSplitCounts(recipients: number, samplePercent: number): AbSplitPreview {
    const safeRecipients = Math.max(0, Math.floor(recipients));
    const percent = Math.min(100, Math.max(0, samplePercent));
    const sample = Math.round(safeRecipients * percent / 100);
    const variantB = Math.floor(sample / 2);
    const variantA = sample - variantB;
    return { sample, variantA, variantB, holdout: safeRecipients - sample };
}
/**
 * Whether the winner send, start plus the A/B window, lands in quiet hours.
 *
 * The start itself can be a legal hour and the remainder still go out at 2am.
 */
export function winnerLandsInQuietHours(input: {
    start: Date;
    windowMinutes: number;
    timeZone: string;
    quietHours: {
        startHour: number;
        endHour: number;
    } | null | undefined;
}): boolean {
    const at = new Date(input.start.getTime() + input.windowMinutes * 60000);
    return isWithinQuietHours(input.quietHours, input.timeZone, at);
}
