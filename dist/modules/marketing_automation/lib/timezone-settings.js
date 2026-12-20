export const DEFAULT_TIME_ZONE_CONFIG = 'defaultTimeZone';
export const BRAND_TIME_ZONE_CONFIG = 'brandTimeZone';
export const QUIET_HOURS_START_CONFIG = 'quietHoursStart';
export const QUIET_HOURS_END_CONFIG = 'quietHoursEnd';
export const QUIET_HOURS_ACTION_CONFIG = 'quietHoursAction';
export const DEFAULT_TIMEZONE_SETTINGS = {
    defaultTimeZone: 'Europe/Warsaw',
    brandTimeZone: null,
    quietHoursStart: 22,
    quietHoursEnd: 8,
    quietHoursAction: 'defer',
};
export function readTimezoneSettings(raw) {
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
export async function loadTimezoneSettings(container, scope) {
    try {
        const service = container.resolve('moduleConfigService');
        const options = { scope, defaultValue: null };
        const [defaultTimeZone, brandTimeZone, quietHoursStart, quietHoursEnd, quietHoursAction] = await Promise.all([
            service.getValue('marketing_automation', DEFAULT_TIME_ZONE_CONFIG, { ...options, defaultValue: DEFAULT_TIMEZONE_SETTINGS.defaultTimeZone }),
            service.getValue('marketing_automation', BRAND_TIME_ZONE_CONFIG, options),
            service.getValue('marketing_automation', QUIET_HOURS_START_CONFIG, { ...options, defaultValue: DEFAULT_TIMEZONE_SETTINGS.quietHoursStart }),
            service.getValue('marketing_automation', QUIET_HOURS_END_CONFIG, { ...options, defaultValue: DEFAULT_TIMEZONE_SETTINGS.quietHoursEnd }),
            service.getValue('marketing_automation', QUIET_HOURS_ACTION_CONFIG, { ...options, defaultValue: DEFAULT_TIMEZONE_SETTINGS.quietHoursAction }),
        ]);
        return readTimezoneSettings({
            defaultTimeZone: typeof defaultTimeZone === 'string' ? defaultTimeZone : undefined,
            brandTimeZone: typeof brandTimeZone === 'string' ? brandTimeZone : null,
            quietHoursStart: typeof quietHoursStart === 'number' ? quietHoursStart : undefined,
            quietHoursEnd: typeof quietHoursEnd === 'number' ? quietHoursEnd : undefined,
            quietHoursAction: quietHoursAction === 'skip' ? 'skip' : 'defer',
        });
    }
    catch {
        return DEFAULT_TIMEZONE_SETTINGS;
    }
}
export async function saveTimezoneSettings(container, scope, settings) {
    const next = readTimezoneSettings(settings);
    const service = container.resolve('moduleConfigService');
    if (!service.setValue)
        return next;
    await service.setValue('marketing_automation', DEFAULT_TIME_ZONE_CONFIG, next.defaultTimeZone, scope);
    await service.setValue('marketing_automation', BRAND_TIME_ZONE_CONFIG, next.brandTimeZone, scope);
    await service.setValue('marketing_automation', QUIET_HOURS_START_CONFIG, next.quietHoursStart, scope);
    await service.setValue('marketing_automation', QUIET_HOURS_END_CONFIG, next.quietHoursEnd, scope);
    await service.setValue('marketing_automation', QUIET_HOURS_ACTION_CONFIG, next.quietHoursAction, scope);
    return next;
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
];
