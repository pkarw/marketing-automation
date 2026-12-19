export type BuyingGroupMember = {
    personEntityId: string;
    role: string | null;
    lastActivityAt: Date | null;
};
export function buyingGroupIsActive(members: BuyingGroupMember[], options: {
    minPeople: number;
    windowDays: number;
    now: Date;
    roles?: string[] | null;
}): boolean {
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
