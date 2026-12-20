export const DEFAULT_TIME_ZONE_CONFIG = 'defaultTimeZone';
export const BRAND_TIME_ZONE_CONFIG = 'brandTimeZone';
export const QUIET_HOURS_START_CONFIG = 'quietHoursStart';
export const QUIET_HOURS_END_CONFIG = 'quietHoursEnd';
export const QUIET_HOURS_ACTION_CONFIG = 'quietHoursAction';
export type QuietHoursAction = 'defer' | 'skip';
export type TimezoneSettings = {
    defaultTimeZone: string;
    brandTimeZone: string | null;
    quietHoursStart: number;
    quietHoursEnd: number;
    quietHoursAction: QuietHoursAction;
};
export const DEFAULT_TIMEZONE_SETTINGS: TimezoneSettings = {
    defaultTimeZone: 'Europe/Warsaw',
    brandTimeZone: null,
    quietHoursStart: 22,
    quietHoursEnd: 8,
    quietHoursAction: 'defer',
};
export function readTimezoneSettings(raw: Partial<TimezoneSettings> | null | undefined): TimezoneSettings {
    const start = Number(raw?.quietHoursStart);
    const end = Number(raw?.quietHoursEnd);
    return {
        defaultTimeZone: typeof raw?.defaultTimeZone === 'string' && raw.defaultTimeZone.trim()
            ? raw.defaultTimeZone.trim()
            : DEFAULT_TIMEZONE_SETTINGS.defaultTimeZone,
        brandTimeZone: typeof raw?.brandTimeZone === 'string' && raw.brandTimeZone.trim() ? raw.brandTimeZone.trim() : null,
        quietHoursStart: Number.isFinite(start) ? Math.min(23, Math.max(0, Math.trunc(start))) : DEFAULT_TIMEZONE_SETTINGS.quietHoursStart,
        quietHoursEnd: Number.isFinite(end) ? Math.min(23, Math.max(0, Math.trunc(end))) : DEFAULT_TIMEZONE_SETTINGS.quietHoursEnd,
        quietHoursAction: raw?.quietHoursAction === 'skip' ? 'skip' : 'defer',
    };
}
export const IANA_TIME_ZONES = [
    'Europe/Warsaw',
    'Europe/Berlin',
    'Europe/London',
    'America/New_York',
    'America/Chicago',
    'America/Los_Angeles',
    'Asia/Tokyo',
    'Asia/Seoul',
    'UTC',
] as const;
