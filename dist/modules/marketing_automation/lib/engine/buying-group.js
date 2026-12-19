export function buyingGroupIsActive(members, options) {
    const since = options.now.getTime() - options.windowDays * 86400000;
    const allowed = options.roles && options.roles.length > 0 ? new Set(options.roles) : null;
    const active = members.filter((member) => {
        if (!member.lastActivityAt || member.lastActivityAt.getTime() < since)
            return false;
        if (allowed && (!member.role || !allowed.has(member.role)))
            return false;
        return true;
    });
    const unique = new Set(active.map((member) => member.personEntityId));
    return unique.size >= options.minPeople;
}
