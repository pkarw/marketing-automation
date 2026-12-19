import { isFrequencyCapped, isPaused, isWithinQuietHours, localHourIn, preferenceCap, usableTimeZone } from "./gates.js";
import { matchesAudience } from "./audience.js";
export function explainDelivery(input) {
    const { facts, policy, now } = input;
    const gates = [];
    let decided = null;
    if (input.exit?.matched) {
        gates.push({
            gate: 'exit',
            outcome: 'drop',
            decisive: true,
            detail: {
                matchedAt: input.exit.matchedAt ?? null,
                stepId: input.exit.stepId ?? null,
            },
        });
        decided = 'exit';
    }
    const record = (gate, outcome, detail) => {
        const decisive = outcome !== 'pass' && decided === null;
        if (decisive)
            decided = gate;
        gates.push({ gate, outcome, decisive, detail });
    };
    /**
     * The audience first, because it decides whether there is anything to send at all.
     *
     * Evaluated through `matchesAudience` rather than the raw evaluator, so the missing-operand veto applies here
     * exactly as it does on the send path — otherwise this screen would cheerfully explain that a never-buyer is in
     * a win-back campaign.
     */
    record('audience', matchesAudience(input.audience, input.subject, { now, logger: input.logger }) ? 'pass' : 'drop');
    // Permission, then scheduling. A refused message is dropped; a deferred one is only later.
    record('consent', facts.suppressed ? 'drop' : 'pass', { suppressed: facts.suppressed });
    record('holdout', facts.holdout?.held ? 'drop' : 'pass', {
        held: facts.holdout?.held === true,
        name: facts.holdout?.name ?? null,
        endsAt: facts.holdout?.endsAt ?? null,
    });
    const serviceActive = facts.serviceGuard?.active === true;
    record('serviceGuard', serviceActive ? 'drop' : 'pass', {
        label: facts.serviceGuard?.label ?? null,
        kind: facts.serviceGuard?.kind ?? null,
        openedAt: facts.serviceGuard?.openedAt ?? null,
    });
    const paused = isPaused(facts.preference, now);
    const snoozed = Boolean(facts.preference?.snoozedUntil && facts.preference.snoozedUntil.getTime() > now.getTime());
    record('pause', paused ? 'defer' : 'pass', {
        pausedUntil: facts.preference?.pausedUntil ? facts.preference.pausedUntil.toISOString() : null,
        snoozedUntil: facts.preference?.snoozedUntil ? facts.preference.snoozedUntil.toISOString() : null,
        reason: snoozed ? 'snooze' : paused ? 'pause' : null,
    });
    const ownCap = preferenceCap(facts.preference);
    const cappedByPreference = ownCap ? isFrequencyCapped(facts.sentInPreferenceWindow, ownCap) : false;
    record('preferenceCap', cappedByPreference ? 'drop' : 'pass', {
        limit: ownCap?.maxMessages ?? null,
        sent: facts.sentInPreferenceWindow,
    });
    const zone = usableTimeZone(facts.timeZone);
    /**
     * The author's chosen hour, reported BEFORE quiet hours because that is the order the executor applies them
     * in: the hour proposes, quiet hours dispose.
     *
     * "It is waiting for nine o'clock" is one of the commonest answers to "why has this not gone out", and without
     * this row the explanation would show six passing gates and no reason. Passes when no hour is authored and when
     * the recipient is already in it — `nextOccurrenceOfHour` sends immediately inside the target hour rather than
     * waiting for the top of it.
     */
    const authoredHour = policy.sendHour ?? null;
    const localHour = localHourIn(zone, now);
    record('sendHour', authoredHour === null || localHour === authoredHour ? 'pass' : 'defer', {
        hour: authoredHour,
        localHour,
        timeZone: zone,
        stoHour: facts.sto?.hour ?? null,
        stoExplanation: facts.sto?.explanation ?? null,
        filteredMppOpens: facts.sto?.filteredMppOpens ?? null,
    });
    const quiet = isWithinQuietHours(policy.quietHours, zone, now);
    record('quietHours', quiet ? 'defer' : 'pass', {
        localHour: localHourIn(zone, now),
        timeZone: zone,
        from: policy.quietHours?.startHour ?? null,
        to: policy.quietHours?.endHour ?? null,
    });
    const cappedByCampaign = policy.frequencyCap
        ? isFrequencyCapped(facts.sentInCampaignWindow, policy.frequencyCap)
        : false;
    record('frequencyCap', cappedByCampaign ? 'drop' : 'pass', {
        limit: policy.frequencyCap?.maxMessages ?? null,
        sent: facts.sentInCampaignWindow,
    });
    return {
        // A deferral is not a send: "they will get it at 8am" is a different answer from "they got it".
        wouldSend: gates.every((gate) => gate.outcome === 'pass'),
        decidedBy: decided,
        gates,
    };
}
