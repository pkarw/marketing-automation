/**
 * A stage nobody reached is zero wide, and the drawing ends in a point.
 *
 * The first version gave it a 2% sliver so that the stage would not look absent. On a campaign where
 * everybody dropped out after entering — four empty stages in a row — those slivers stacked into a single
 * hairline running the height of the chart, which reads as a rendering fault rather than as "nobody got
 * here", and the taper down to it reads as a spike. A true zero is the honest width; it is the caller's job
 * to show the empty stages as empty, which it does by drawing a guide where there is no band.
 */
const EMPTY_BAND_RATIO = 0;
export function buildFunnelBands(stages) {
    if (stages.length === 0)
        return [];
    /**
     * Scaled against the WIDEST stage, not against the first.
     *
     * They are normally the same, because a funnel narrows. They are not the same when a later stage counts
     * more people — which happens for real: "ordered afterwards" can exceed "clicked" when somebody buys
     * without clicking the message. Scaling against the first would then draw a band wider than the chart.
     */
    const widest = Math.max(...stages.map((stage) => Math.max(stage.people, 0)));
    const entered = Math.max(stages[0].people, 0);
    const ratioFor = (people) => {
        if (widest <= 0)
            return EMPTY_BAND_RATIO;
        const exact = Math.max(people, 0) / widest;
        /**
         * A floor for a stage somebody DID reach, so a handful of people out of thousands is still visible
         * rather than rounding away to an invisible edge. It does not apply to zero: zero is drawn as zero.
         */
        return exact <= 0 ? EMPTY_BAND_RATIO : Math.max(exact, 0.02);
    };
    return stages.map((stage, at) => {
        const previous = at > 0 ? Math.max(stages[at - 1].people, 0) : null;
        const next = stages[at + 1];
        return {
            key: stage.key,
            people: Math.max(stage.people, 0),
            topRatio: ratioFor(stage.people),
            // The last band does not taper: there is nothing below it to taper towards, and inventing a point
            // would draw a conversion that was never measured.
            bottomRatio: next ? ratioFor(next.people) : ratioFor(stage.people),
            // Null rather than zero when the previous stage was empty: nobody converted from nobody, and 0%
            // would claim everyone dropped out.
            fromPrevious: previous === null ? null : previous === 0 ? null : Math.max(stage.people, 0) / previous,
            shareOfFirst: entered === 0 ? null : Math.max(stage.people, 0) / entered,
        };
    });
}
