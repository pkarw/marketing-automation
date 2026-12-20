export const FALLBACK_TIME_ZONE = 'UTC';
/**
 * Recipient timezone cascade: contact profile, then brand/channel, then organization, then UTC.
 *
 * A missing contact timezone used to jump straight to UTC, which sent European shops mail at the
 * wrong local hour. Organization default is the last civil fallback before UTC.
 */
export function resolveTimeZoneCascade(input) {
    const contact = input.contactTimeZone?.trim();
    if (contact && usableTimeZone(contact) === contact)
        return { timeZone: contact, source: 'contact' };
    const brand = input.brandTimeZone?.trim();
    if (brand && usableTimeZone(brand) === brand)
        return { timeZone: brand, source: 'brand' };
    const organization = input.organizationTimeZone?.trim();
    if (organization && usableTimeZone(organization) === organization)
        return { timeZone: organization, source: 'organization' };
    return { timeZone: FALLBACK_TIME_ZONE, source: 'utc' };
}
/**
 * Detects a DST gap or overlap around `at` by comparing the local hour one hour earlier and later.
 *
 * Spring-forward skips a local hour; fall-back repeats one. Quiet hours and send-time both consult
 * this so a deferred send never lands in a missing hour or fires twice in a repeated hour.
 */
export function detectDstTransition(timeZone, at) {
    const zone = usableTimeZone(timeZone);
    const hour = localHourIn(zone, at);
    const previous = localHourIn(zone, new Date(at.getTime() - 3600000));
    const next = localHourIn(zone, new Date(at.getTime() + 3600000));
    const expectedNext = (hour + 1) % 24;
    const expectedPrev = (hour + 23) % 24;
    if (next !== expectedNext && previous === expectedPrev)
        return 'spring_forward';
    if (previous !== expectedPrev && next === expectedNext)
        return 'fall_back';
    return 'none';
}
/**
 * First legal instant at or after `at` in `timeZone`.
 *
 * During a spring-forward gap the requested local clock time does not exist, so the send moves to
 * the first minute after the jump rather than inventing 02:30.
 */
export function firstLegalInstant(timeZone, at) {
    const zone = usableTimeZone(timeZone);
    if (detectDstTransition(zone, at) !== 'spring_forward')
        return at;
    for (let minutes = 1; minutes <= 180; minutes += 1) {
        const candidate = new Date(at.getTime() + minutes * 60000);
        if (detectDstTransition(zone, candidate) !== 'spring_forward')
            return candidate;
    }
    return at;
}
export function isFrequencyCapped(sentInWindow, cap) {
    if (!cap || cap.maxMessages <= 0 || cap.windowHours <= 0)
        return false;
    return sentInWindow >= cap.maxMessages;
}
export function frequencyWindowStart(at, cap) {
    return new Date(at.getTime() - cap.windowHours * 3600000);
}
/**
 * A timezone Intl accepts, or UTC.
 *
 * The same tolerance `localHourIn` applies, exported because SQL needs it too: `at time zone ?` is a bound
 * parameter, so a typo in a customer's profile cannot inject anything — but Postgres does raise on a name it
 * does not know, which turned one bad profile row into a failed step. Falling back to UTC is what the rest of
 * the timing code already does.
 */
export function usableTimeZone(timeZone) {
    if (!timeZone)
        return 'UTC';
    try {
        new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hour12: false }).format(new Date(0));
        return timeZone;
    }
    catch {
        return 'UTC';
    }
}
/**
 * The subject's local hour, falling back to UTC for a timezone Intl rejects.
 *
 * A bad timezone string must not stop a send — it comes from customer data, and refusing to
 * message somebody because their profile has a typo is worse than messaging them in UTC.
 */
export function localHourIn(timeZone, at) {
    try {
        const formatted = new Intl.DateTimeFormat('en-GB', {
            timeZone,
            hour: '2-digit',
            hour12: false,
        }).format(at);
        const hour = Number.parseInt(formatted, 10);
        return Number.isFinite(hour) ? hour % 24 : at.getUTCHours();
    }
    catch {
        return at.getUTCHours();
    }
}
/**
 * The subject's local minute-within-the-hour, with the same UTC fallback as `localHourIn`.
 *
 * Needed because not every zone is a whole number of hours from UTC. India is +05:30, South Australia +09:30,
 * Nepal +05:45 — so the top of the UTC hour is :30 or :45 on their clocks.
 */
function localMinuteIn(timeZone, at) {
    try {
        const formatted = new Intl.DateTimeFormat('en-GB', { timeZone, minute: '2-digit', hour12: false }).format(at);
        const minute = Number.parseInt(formatted, 10);
        return Number.isFinite(minute) ? minute % 60 : at.getUTCMinutes();
    }
    catch {
        return at.getUTCMinutes();
    }
}
/**
 * The top of the subject's LOCAL hour, not of ours.
 *
 * Both deferrals snap so a message lands at 08:00 rather than at 08:37 because that is when the campaign
 * happened to fire. Snapping the UTC minutes to zero does that only for whole-hour offsets: in Asia/Kolkata a
 * "deferred to 08:00" send arrived at 08:30, every time, and the two screens that print the local hour agreed
 * with each other while both disagreed with the clock the recipient was reading.
 *
 * Seconds and milliseconds come from the UTC instant deliberately: every real zone offset is a whole number of
 * minutes, so they are the same on both clocks.
 */
function snapToLocalHour(timeZone, at) {
    const minute = localMinuteIn(timeZone, at);
    return new Date(at.getTime() - (minute * 60000 + at.getUTCSeconds() * 1000 + at.getUTCMilliseconds()));
}
function isQuietHour(hour, { startHour, endHour }) {
    if (startHour === endHour)
        return false;
    // A window like 21 → 08 wraps past midnight, so the test has to be a union, not a range.
    return startHour < endHour
        ? hour >= startHour && hour < endHour
        : hour >= startHour || hour < endHour;
}
export function isWithinQuietHours(window, timeZone, at) {
    if (!window)
        return false;
    return isQuietHour(localHourIn(timeZone, at), window);
}
const MINUTES_STEP = 15;
const MAX_LOOKAHEAD_MINUTES = 48 * 60;
/**
 * The first moment at or after `at` that is outside the quiet window.
 *
 * Deliberately found by stepping forward in quarter hours rather than by constructing a local
 * wall-clock time and converting back: that conversion needs the zone's offset at the target
 * instant, which is exactly what breaks across a daylight-saving boundary. Stepping asks the
 * same question the gate asks, so the two can never disagree.
 */
export function nextAllowedSendTime(window, timeZone, at) {
    const zone = usableTimeZone(timeZone);
    const legal = firstLegalInstant(zone, at);
    if (!isWithinQuietHours(window, zone, legal))
        return legal;
    for (let minutes = MINUTES_STEP; minutes <= MAX_LOOKAHEAD_MINUTES; minutes += MINUTES_STEP) {
        const candidate = firstLegalInstant(zone, new Date(legal.getTime() + minutes * 60000));
        if (isWithinQuietHours(window, zone, candidate))
            continue;
        // Snap to the top of the SUBJECT's hour so deferred sends land at 08:00 on their clock rather than at
        // whatever minute the campaign happened to be triggered on. Only if the snapped instant is still
        // allowed — flooring moves backwards, which could re-enter the window we just left.
        const snapped = snapToLocalHour(zone, candidate);
        return snapped >= legal && !isWithinQuietHours(window, zone, snapped) ? snapped : candidate;
    }
    // Unreachable for any window narrower than 24h, which `isQuietHour` guarantees by treating
    // startHour === endHour as "never quiet". Returning `at` keeps the send rather than losing it.
    return at;
}
/**
 * How long after the authored hour a LATE resume still counts as that hour.
 *
 * A run parked for an authored 09:00 and resumed at 10:05 — the queue was behind, or a wait ended a few
 * minutes late — found the local hour was 10, not 9, and waited for the next 9 o'clock: twenty-three hours
 * for one minute of lateness. Nobody authoring "send at nine" means "or tomorrow if you are five minutes
 * late", and a campaign that drifts a day per hiccup is one an operator stops trusting.
 *
 * Two hours, not the rest of the day. The authored hour exists so a message lands at a civilised time, and
 * 09:00 slipping to 11:00 keeps that promise while 09:00 slipping to 23:00 does not — quiet hours would catch
 * the worst of it, but only where an operator configured them, and this must be right without that.
 */
export const SEND_HOUR_GRACE_HOURS = 2;
/**
 * The next instant at which the subject's local clock reads `hour`.
 *
 * Returns `at` unchanged when it is already that hour, so a send whose optimal moment has arrived goes
 * out now rather than being deferred a full day by its own optimisation — and also when `at` is within
 * `SEND_HOUR_GRACE_HOURS` after it, which is the late-resume case.
 *
 * Steps in whole hours and snaps to the top of the hour for the same reason `nextAllowedSendTime` does:
 * a message deferred to "the customer's 9am" should land at 09:00, not at 09:37 because that is when the
 * campaign happened to fire.
 */
export function nextOccurrenceOfHour(hour, timeZone, at) {
    const target = Math.min(Math.max(Math.trunc(hour), 0), 23);
    if (localHourIn(timeZone, at) === target)
        return at;
    /**
     * Late, but not late enough to be worth a day.
     *
     * Looks BACK in whole hours rather than comparing hour numbers, so it does not have to reason about
     * midnight, about a day boundary between `at` and the target, or about a DST shift that makes an hour
     * number appear twice.
     */
    for (let hours = 1; hours <= SEND_HOUR_GRACE_HOURS; hours += 1) {
        if (localHourIn(timeZone, new Date(at.getTime() - hours * 3600000)) === target)
            return at;
    }
    for (let hours = 1; hours <= 48; hours += 1) {
        const candidate = new Date(at.getTime() + hours * 3600000);
        if (localHourIn(timeZone, candidate) !== target)
            continue;
        const snapped = snapToLocalHour(timeZone, candidate);
        // Snapping backwards must not land before the caller's instant, nor drop out of the target hour.
        if (snapped.getTime() >= at.getTime() && localHourIn(timeZone, snapped) === target)
            return snapped;
        return candidate;
    }
    // A timezone we cannot reason about should not park a send forever.
    return at;
}
/** A week, as the window the customer's own cap is expressed in. */
export const PREFERENCE_WINDOW_HOURS = 168;
/**
 * The customer's cap as a window, or null.
 *
 * Evaluated as a SECOND cap rather than merged with the tenant's: merging would mean normalising two windows
 * into one, and "three a week" plus "two a day" have an exact answer only if both are checked as written.
 */
export function preferenceCap(preference) {
    if (!preference || preference.maxPerWeek === null)
        return null;
    if (!Number.isFinite(preference.maxPerWeek) || preference.maxPerWeek <= 0)
        return null;
    return { maxMessages: preference.maxPerWeek, windowHours: PREFERENCE_WINDOW_HOURS };
}
/**
 * Whether the recipient has asked not to be messaged yet.
 *
 * A pause DEFERS rather than drops: unlike an unsubscribe, which is "no", this is "not now" — and the engine
 * already parks a run for as long as an author's wait says, so honouring it needs no new machinery.
 */
export function pauseUntil(preference) {
    const paused = preference?.pausedUntil ?? null;
    const snoozed = preference?.snoozedUntil ?? null;
    if (paused && snoozed)
        return paused.getTime() >= snoozed.getTime() ? paused : snoozed;
    return paused ?? snoozed;
}
export function isPaused(preference, at) {
    const until = pauseUntil(preference);
    if (!until)
        return false;
    return until.getTime() > at.getTime();
}
export function isSnoozed(preference, at) {
    if (!preference?.snoozedUntil)
        return false;
    return preference.snoozedUntil.getTime() > at.getTime();
}
/** The largest pause a customer may choose. Beyond a year, "pause" is an unsubscribe with extra steps. */
export const MAX_PAUSE_DAYS = 365;
