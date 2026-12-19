export const ATTRIBUTION_CONFIG_KEY = 'attributionConfig';
export const SALES_REPLY_PAUSE_CONFIG_KEY = 'salesReplyAutoPauseConfig';
export const PRICE_DROP_CONFIG_KEY = 'priceDropConfig';
export const BACK_IN_STOCK_CONFIG_KEY = 'backInStockConfig';
export type AttributionConfig = {
    model: 'first_touch' | 'last_touch' | 'linear';
    emailClickDays: number;
    emailOpenEnabled: boolean;
    emailOpenDays: number;
    smsClickHours: number;
    dealDays: number;
    formDays: number;
    revenueMode: 'net_paid' | 'gross_placed';
};
export const DEFAULT_ATTRIBUTION_CONFIG: AttributionConfig = {
    model: 'last_touch',
    emailClickDays: 7,
    emailOpenEnabled: false,
    emailOpenDays: 3,
    smsClickHours: 24,
    dealDays: 60,
    formDays: 30,
    revenueMode: 'net_paid',
};
export type SalesReplyAutoPauseConfig = {
    enabled: boolean;
    scope: 'person' | 'company';
    reaction: 'pause' | 'exit';
    pauseDays: number;
};
export const DEFAULT_SALES_REPLY_PAUSE_CONFIG: SalesReplyAutoPauseConfig = {
    enabled: true,
    scope: 'person',
    reaction: 'pause',
    pauseDays: 14,
};
export type PriceDropConfig = {
    minimumDropPercent: number;
    cooldownDays: number;
    includeAbandonedCarts: boolean;
};
export const DEFAULT_PRICE_DROP_CONFIG: PriceDropConfig = {
    minimumDropPercent: 10,
    cooldownDays: 7,
    includeAbandonedCarts: false,
};
export type BackInStockConfig = {
    minAvailable: number;
    batchSize: number;
    batchIntervalMinutes: number;
    haltBelow: number;
    throttleEnabled: boolean;
};
export const DEFAULT_BACK_IN_STOCK_CONFIG: BackInStockConfig = {
    minAvailable: 1,
    batchSize: 25,
    batchIntervalMinutes: 30,
    haltBelow: 2,
    throttleEnabled: true,
};
export function readAttributionConfig(value: unknown): AttributionConfig {
    const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    const model = raw.model === 'first_touch' || raw.model === 'linear' || raw.model === 'last_touch'
        ? raw.model
        : DEFAULT_ATTRIBUTION_CONFIG.model;
    const revenueMode = raw.revenueMode === 'gross_placed' ? 'gross_placed' : 'net_paid';
    const num = (key: keyof AttributionConfig, fallback: number, min: number, max: number) => {
        const parsed = Number(raw[key]);
        return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
    };
    return {
        model,
        emailClickDays: num('emailClickDays', 7, 1, 90),
        emailOpenEnabled: raw.emailOpenEnabled === true,
        emailOpenDays: num('emailOpenDays', 3, 1, 14),
        smsClickHours: num('smsClickHours', 24, 1, 168),
        dealDays: num('dealDays', 60, 7, 180),
        formDays: num('formDays', 30, 1, 180),
        revenueMode,
    };
}
export function readSalesReplyPauseConfig(value: unknown): SalesReplyAutoPauseConfig {
    const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    return {
        enabled: raw.enabled !== false,
        scope: raw.scope === 'company' ? 'company' : 'person',
        reaction: raw.reaction === 'exit' ? 'exit' : 'pause',
        pauseDays: Number.isFinite(Number(raw.pauseDays)) ? Math.min(180, Math.max(1, Number(raw.pauseDays))) : 14,
    };
}
