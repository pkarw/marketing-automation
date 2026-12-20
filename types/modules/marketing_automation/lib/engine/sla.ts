export function percentile(values: number[], p: number): number {
    if (values.length === 0)
        return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[index] ?? 0;
}
export function slaFromSamples(samples: number[]) {
    return {
        p50: percentile(samples, 50),
        p95: percentile(samples, 95),
        p99: percentile(samples, 99),
        count: samples.length,
    };
}
export const GA_BENCHMARK_TARGETS = {
    segment100kMs: 2000,
    segment1mMs: 15000,
    broadcastPerSec: 500,
    lostMessages: 0,
} as const;
export function evaluateBenchmark(result: {
    segment100kMs: number;
    segment1mMs: number;
    broadcastPerSec: number;
    lostMessages: number;
}) {
    return {
        segment100k: result.segment100kMs <= GA_BENCHMARK_TARGETS.segment100kMs,
        segment1m: result.segment1mMs <= GA_BENCHMARK_TARGETS.segment1mMs,
        broadcast: result.broadcastPerSec >= GA_BENCHMARK_TARGETS.broadcastPerSec,
        aimd: result.lostMessages === GA_BENCHMARK_TARGETS.lostMessages,
    };
}
export const UPGRADE_CHECKLIST = [
    { id: 'privacy', href: '/backend/marketing/compliance' },
    { id: 'encryption', href: '/backend/marketing/compliance' },
    { id: 'rehash', href: '/backend/marketing/compliance' },
    { id: 'secrets', href: '/backend/marketing/channels' },
    { id: 'queue', href: '/backend/marketing/sla' },
    { id: 'openapi', href: '/backend/marketing/developers' },
] as const;
