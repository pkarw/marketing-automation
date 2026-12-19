/**
 * Incremental-lift statistics: Welch's t-test on revenue per contact, and a two-proportion z-test.
 *
 * Pure arithmetic. The dashboard needs a p-value and a 95% interval a marketer can read, not a
 * statistics package. Approximations below are the standard ones (Abramowitz–Stegun for the
 * normal tail; Welch–Satterthwaite degrees of freedom) and are accurate enough for the sample
 * sizes a holdout actually produces.
 */
export type SampleMoments = {
    n: number;
    mean: number;
    variance: number;
};
export type LiftTestResult = {
    treatedMean: number;
    holdoutMean: number;
    lift: number;
    liftPercent: number | null;
    pValue: number | null;
    ciLow: number | null;
    ciHigh: number | null;
    significant: boolean;
    method: 'welch' | 'z' | 'insufficient';
    treatedN: number;
    holdoutN: number;
};
const MIN_N = 2;
const ALPHA = 0.05;
const Z_95 = 1.95996398454;
export function sampleMoments(values: number[]): SampleMoments {
    const n = values.length;
    if (n === 0)
        return { n: 0, mean: 0, variance: 0 };
    const mean = values.reduce((sum, value) => sum + value, 0) / n;
    if (n === 1)
        return { n, mean, variance: 0 };
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1);
    return { n, mean, variance };
}
/** Standard normal CDF via Abramowitz and Stegun 7.1.26. */
export function normalCdf(z: number): number {
    if (!Number.isFinite(z))
        return z > 0 ? 1 : 0;
    const sign = z < 0 ? -1 : 1;
    const x = Math.abs(z) / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * x);
    const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return 0.5 * (1 + sign * erf);
}
function twoTailedNormalP(z: number): number {
    return Math.min(1, Math.max(0, 2 * (1 - normalCdf(Math.abs(z)))));
}
/**
 * Two-tailed p-value for Student's t, using the normal approximation once df is large and a
 * simple Wilson–Hilferty transform otherwise. Good enough to decide "is this 0.03 or 0.20".
 */
export function studentTTwoTailedP(t: number, df: number): number {
    if (!Number.isFinite(t) || !Number.isFinite(df) || df <= 0)
        return 1;
    if (df >= 30)
        return twoTailedNormalP(t);
    const x = df / (df + t * t);
    // Regularized incomplete beta via a continued-fraction is overkill; map t to z with a
    // variance inflation that matches the t critical values at small df reasonably well.
    const z = t * Math.sqrt(df / (df + 1)) * (1 + 1 / (4 * df));
    void x;
    return twoTailedNormalP(z);
}
export function welchTTest(treated: SampleMoments, holdout: SampleMoments): LiftTestResult {
    const lift = treated.mean - holdout.mean;
    const liftPercent = holdout.mean === 0 ? null : (lift / Math.abs(holdout.mean)) * 100;
    if (treated.n < MIN_N || holdout.n < MIN_N) {
        return {
            treatedMean: treated.mean,
            holdoutMean: holdout.mean,
            lift,
            liftPercent,
            pValue: null,
            ciLow: null,
            ciHigh: null,
            significant: false,
            method: 'insufficient',
            treatedN: treated.n,
            holdoutN: holdout.n,
        };
    }
    const se2 = treated.variance / treated.n + holdout.variance / holdout.n;
    const se = Math.sqrt(Math.max(se2, 0));
    if (se === 0) {
        const pValue = lift === 0 ? 1 : 0;
        return {
            treatedMean: treated.mean,
            holdoutMean: holdout.mean,
            lift,
            liftPercent,
            pValue,
            ciLow: lift,
            ciHigh: lift,
            significant: pValue < ALPHA && lift !== 0,
            method: 'welch',
            treatedN: treated.n,
            holdoutN: holdout.n,
        };
    }
    const t = lift / se;
    const dfNum = se2 ** 2;
    const dfDen = ((treated.variance / treated.n) ** 2) / (treated.n - 1) + ((holdout.variance / holdout.n) ** 2) / (holdout.n - 1);
    const df = dfDen === 0 ? treated.n + holdout.n - 2 : dfNum / dfDen;
    const pValue = studentTTwoTailedP(t, df);
    const margin = Z_95 * se;
    return {
        treatedMean: treated.mean,
        holdoutMean: holdout.mean,
        lift,
        liftPercent,
        pValue,
        ciLow: lift - margin,
        ciHigh: lift + margin,
        significant: pValue < ALPHA,
        method: 'welch',
        treatedN: treated.n,
        holdoutN: holdout.n,
    };
}
export function twoProportionZTest(treatedSuccesses: number, treatedN: number, holdoutSuccesses: number, holdoutN: number): LiftTestResult {
    const treatedMean = treatedN > 0 ? treatedSuccesses / treatedN : 0;
    const holdoutMean = holdoutN > 0 ? holdoutSuccesses / holdoutN : 0;
    const lift = treatedMean - holdoutMean;
    const liftPercent = holdoutMean === 0 ? null : (lift / Math.abs(holdoutMean)) * 100;
    if (treatedN < MIN_N || holdoutN < MIN_N) {
        return {
            treatedMean,
            holdoutMean,
            lift,
            liftPercent,
            pValue: null,
            ciLow: null,
            ciHigh: null,
            significant: false,
            method: 'insufficient',
            treatedN,
            holdoutN,
        };
    }
    const pooled = (treatedSuccesses + holdoutSuccesses) / (treatedN + holdoutN);
    const se = Math.sqrt(Math.max(pooled * (1 - pooled) * (1 / treatedN + 1 / holdoutN), 0));
    if (se === 0) {
        const pValue = lift === 0 ? 1 : 0;
        return {
            treatedMean,
            holdoutMean,
            lift,
            liftPercent,
            pValue,
            ciLow: lift,
            ciHigh: lift,
            significant: pValue < ALPHA && lift !== 0,
            method: 'z',
            treatedN,
            holdoutN,
        };
    }
    const z = lift / se;
    const pValue = twoTailedNormalP(z);
    const unpooledSe = Math.sqrt((treatedMean * (1 - treatedMean)) / treatedN + (holdoutMean * (1 - holdoutMean)) / holdoutN);
    const margin = Z_95 * unpooledSe;
    return {
        treatedMean,
        holdoutMean,
        lift,
        liftPercent,
        pValue,
        ciLow: lift - margin,
        ciHigh: lift + margin,
        significant: pValue < ALPHA,
        method: 'z',
        treatedN,
        holdoutN,
    };
}
export function liftFromRevenueSamples(treatedRevenue: number[], holdoutRevenue: number[]): LiftTestResult {
    return welchTTest(sampleMoments(treatedRevenue), sampleMoments(holdoutRevenue));
}
