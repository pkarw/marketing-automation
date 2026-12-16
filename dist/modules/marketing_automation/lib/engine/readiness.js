/**
 * The checklist, in the order somebody should work through it.
 *
 * Ordered by dependency rather than by importance: there is no point publishing a campaign that cannot send,
 * and no point writing segments before there is a campaign to use them in.
 */
export function evaluateReadiness(facts) {
    return [
        {
            id: 'email_channel',
            severity: 'blocking',
            done: facts.emailChannelConfigured,
            href: '/backend/profile/communication-channels',
        },
        {
            id: 'tracking',
            /**
             * Blocking, because without it nothing sends.
             *
             * This was 'recommended' on the reasoning that a campaign without tracking still sends and merely
             * cannot report. It no longer does: the signing secret is also what builds the unsubscribe link, and
             * `sendEmailStep` refuses a marketing send it cannot give an opt-out — so an unconfigured install
             * skips every send. Advising about that would be advising about silence.
             */
            severity: 'blocking',
            done: facts.trackingSecretConfigured && facts.publicBaseUrlConfigured,
        },
        {
            id: 'first_campaign',
            severity: 'blocking',
            done: facts.campaignCount > 0,
            href: '/backend/marketing/campaigns',
        },
        {
            id: 'publish',
            severity: 'blocking',
            done: facts.enabledCampaignCount > 0,
            href: '/backend/marketing/campaigns',
        },
        {
            id: 'first_run',
            severity: 'recommended',
            done: facts.runCount > 0,
        },
        {
            /**
             * Recommended rather than blocking, and only when the scheduler is actually installed.
             *
             * An installation without the scheduler has no scheduled campaigns by design, and telling that operator
             * they are missing something would be wrong. An installation WITH it and without these two is missing
             * every periodic campaign and does not know.
             */
            id: 'schedules',
            /**
             * `recommended`, and deliberately so — this was re-examined and the grade is right.
             *
             * An audit proposed grading it `blocking` where the scheduler is installed and these two jobs are not,
             * reasoning that every periodic campaign then silently never runs. The consequence is real; the grade
             * would not be. `blocking` is defined one screen down as "nothing will be delivered until it is done", and
             * an installation without a scheduler still delivers every EVENT-triggered campaign. Calling it blocking
             * would make `isReadyToSend` answer a question it was not asked, and tell an operator whose welcome
             * sequence is working perfectly that nothing can send.
             *
             * The real gap the audit found is in the WORDING on the setup screen, not in this severity: "Ready to
             * send" is true and incomplete. That is fixed where it is said, not by mislabelling the fact here.
             */
            severity: 'recommended',
            done: facts.schedulesRegistered !== false,
            href: '/backend/config/scheduled-jobs',
        },
        {
            id: 'segments',
            severity: 'recommended',
            done: facts.segmentCount > 0,
            href: '/backend/marketing/segments',
        },
        {
            id: 'content_blocks',
            severity: 'recommended',
            done: facts.contentBlockCount > 0,
            href: '/backend/marketing/content-blocks',
        },
    ];
}
/** Nothing will be delivered until every blocking check passes, which is the sentence the screen leads with. */
export function isReadyToSend(checks) {
    return checks.every((check) => check.severity !== 'blocking' || check.done);
}
export function remainingCount(checks) {
    return checks.filter((check) => !check.done).length;
}
