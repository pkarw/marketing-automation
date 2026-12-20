import { detectDstTransition, isWithinQuietHours, localHourIn, nextAllowedSendTime, resolveTimeZoneCascade, usableTimeZone, type QuietHoursWindow, } from "./gates.js";
export type QuietHoursSimulationInput = {
    at: Date;
    window: QuietHoursWindow | null;
    contactTimeZone?: string | null;
    brandTimeZone?: string | null;
    organizationTimeZone?: string | null;
    zones?: string[];
};
export type QuietHoursSimulationRow = {
    timeZone: string;
    source: 'contact' | 'brand' | 'organization' | 'utc' | 'explicit';
    localHour: number;
    dst: ReturnType<typeof detectDstTransition>;
    quiet: boolean;
    sendAt: string;
};
/**
 * Live Quiet Hours / DST preview for settings and campaign inspectors.
 *
 * Pure: no I/O. The UI feeds the same cascade the dispatcher uses, so the preview cannot
 * disagree with the send gate.
 */
export function simulateQuietHours(input: QuietHoursSimulationInput): QuietHoursSimulationRow[] {
    const cascade = resolveTimeZoneCascade({
        contactTimeZone: input.contactTimeZone,
        brandTimeZone: input.brandTimeZone,
        organizationTimeZone: input.organizationTimeZone,
    });
    const zones = (input.zones && input.zones.length > 0)
        ? input.zones.map((zone) => usableTimeZone(zone))
        : [cascade.timeZone, 'Europe/Warsaw', 'America/New_York', 'Asia/Tokyo'];
    const unique = [...new Set(zones)];
    return unique.map((timeZone) => {
        const sendAt = nextAllowedSendTime(input.window, timeZone, input.at);
        return {
            timeZone,
            source: timeZone === cascade.timeZone ? cascade.source : 'explicit',
            localHour: localHourIn(timeZone, input.at),
            dst: detectDstTransition(timeZone, input.at),
            quiet: isWithinQuietHours(input.window, timeZone, input.at),
            sendAt: sendAt.toISOString(),
        };
    });
}
