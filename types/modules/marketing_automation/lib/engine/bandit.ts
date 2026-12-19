/**
 * Thompson Sampling for Intelligent Selection.
 *
 * Click and conversion goals use a Beta-Binomial posterior. Net revenue uses a
 * Normal-Gamma style posterior over the mean revenue per recipient. Every
 * variant keeps at least `explorationFloor` of traffic so a seasonal shift can
 * still be observed.
 */
export const DEFAULT_EXPLORATION_FLOOR = 0.1;
export const DEFAULT_MIN_SAMPLE_SIZE = 100;
export const DEFAULT_MIN_CONVERSIONS = 15;
export type BanditGoal = 'net_revenue' | 'conversion' | 'clicks';
export type BanditArmStats = {
    key: string;
    impressions: number;
    clicks: number;
    conversions: number;
    netRevenue: number;
};
export type BanditWeights = Record<string, number>;
function clamp01(value: number): number {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(1, Math.max(0, value));
}
/** Deterministic LCG so a unit test can freeze the draw. */
export function mulberry32(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function sampleGamma(shape: number, rng: () => number): number {
    if (shape < 1) {
        const u = Math.max(rng(), 1e-12);
        return sampleGamma(shape + 1, rng) * u ** (1 / shape);
    }
    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    for (;;) {
        let x: number;
        let v: number;
        do {
            const u1 = Math.max(rng(), 1e-12);
            const u2 = rng();
            x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
            v = 1 + c * x;
        } while (v <= 0);
        v = v * v * v;
        const u = Math.max(rng(), 1e-12);
        if (u < 1 - 0.0331 * (x * x) * (x * x))
            return d * v;
        if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v)))
            return d * v;
    }
}
export function sampleBeta(alpha: number, beta: number, rng: () => number): number {
    const a = Math.max(alpha, 1e-6);
    const b = Math.max(beta, 1e-6);
    const x = sampleGamma(a, rng);
    const y = sampleGamma(b, rng);
    return x / (x + y);
}
function sampleNormal(mean: number, variance: number, rng: () => number): number {
    const u1 = Math.max(rng(), 1e-12);
    const u2 = rng();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + Math.sqrt(Math.max(variance, 1e-9)) * z;
}
export function equalWeights(keys: string[]): BanditWeights {
    const share = keys.length === 0 ? 0 : 1 / keys.length;
    return Object.fromEntries(keys.map((key) => [key, share]));
}
export function applyExplorationFloor(weights: BanditWeights, floor: number): BanditWeights {
    const keys = Object.keys(weights);
    if (keys.length === 0)
        return {};
    const minShare = Math.min(Math.max(floor, 0), 1 / keys.length);
    const lifted: BanditWeights = {};
    for (const key of keys)
        lifted[key] = Math.max(weights[key] ?? 0, minShare);
    const total = Object.values(lifted).reduce((sum, value) => sum + value, 0);
    const normalized: BanditWeights = {};
    for (const key of keys)
        normalized[key] = total > 0 ? lifted[key] / total : 1 / keys.length;
    return normalized;
}
export function coldStartActive(arms: BanditArmStats[], minSampleSize: number, minConversions: number): boolean {
    if (arms.length === 0)
        return true;
    return arms.some((arm) => arm.impressions < minSampleSize && arm.conversions < minConversions);
}
export function thompsonWeights(input: {
    arms: BanditArmStats[];
    goal: BanditGoal;
    explorationFloor?: number;
    minSampleSize?: number;
    minConversions?: number;
    seed?: number;
    draws?: number;
}): {
    weights: BanditWeights;
    coldStart: boolean;
} {
    const keys = input.arms.map((arm) => arm.key);
    const floor = input.explorationFloor ?? DEFAULT_EXPLORATION_FLOOR;
    const minSample = input.minSampleSize ?? DEFAULT_MIN_SAMPLE_SIZE;
    const minConversions = input.minConversions ?? DEFAULT_MIN_CONVERSIONS;
    if (coldStartActive(input.arms, minSample, minConversions)) {
        return { weights: equalWeights(keys), coldStart: true };
    }
    const rng = mulberry32(input.seed ?? 1);
    const draws = input.draws ?? 400;
    const wins: Record<string, number> = Object.fromEntries(keys.map((key) => [key, 0]));
    for (let i = 0; i < draws; i += 1) {
        let bestKey = keys[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const arm of input.arms) {
            let score: number;
            if (input.goal === 'net_revenue') {
                const n = Math.max(arm.impressions, 1);
                const mean = arm.netRevenue / n;
                const variance = Math.max(Math.abs(mean), 1) / n;
                score = sampleNormal(mean, variance, rng);
            }
            else {
                const successes = input.goal === 'clicks' ? arm.clicks : arm.conversions;
                const failures = Math.max(arm.impressions - successes, 0);
                score = sampleBeta(1 + successes, 1 + failures, rng);
            }
            if (score > bestScore) {
                bestScore = score;
                bestKey = arm.key;
            }
        }
        wins[bestKey] += 1;
    }
    const raw: BanditWeights = {};
    for (const key of keys)
        raw[key] = wins[key] / draws;
    return { weights: applyExplorationFloor(raw, floor), coldStart: false };
}
export function estimatedLiftVsEqual(arms: BanditArmStats[], weights: BanditWeights): number {
    if (arms.length === 0)
        return 0;
    const equal = 1 / arms.length;
    let bandit = 0;
    let baseline = 0;
    for (const arm of arms) {
        const per = arm.impressions > 0 ? arm.netRevenue / arm.impressions : 0;
        bandit += per * (weights[arm.key] ?? 0);
        baseline += per * equal;
    }
    return bandit - baseline;
}
export function pickArmByWeight(weights: BanditWeights, point: number): string | null {
    const keys = Object.keys(weights);
    if (keys.length === 0)
        return null;
    const clamped = clamp01(point);
    let cumulative = 0;
    for (const key of keys) {
        cumulative += weights[key] ?? 0;
        if (clamped < cumulative)
            return key;
    }
    return keys[keys.length - 1];
}
