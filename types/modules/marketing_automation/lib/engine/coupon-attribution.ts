export type IssuedCouponRow = {
    campaignId: string;
    promotionId: string | null;
    redeemedAt: Date | null;
    issuedAt: Date;
    discountAmount: number;
    orderNet: number;
    refunded: number;
};
export type CouponAttribution = {
    issued: number;
    redeemed: number;
    redemptionRate: number;
    trueNetRevenue: number;
    discountCost: number;
    effectivePromoCost: number;
    aovWithCode: number;
    aovWithoutCode: number;
    averageRedeemHours: number | null;
};
export function attributeCoupons(rows: IssuedCouponRow[], ordersWithoutCode: Array<{
    net: number;
}>): CouponAttribution {
    const issued = rows.length;
    const redeemedRows = rows.filter((row) => row.redeemedAt);
    const redeemed = redeemedRows.length;
    const trueNetRevenue = redeemedRows.reduce((sum, row) => sum + Math.max(0, row.orderNet - row.refunded), 0);
    const discountCost = redeemedRows.reduce((sum, row) => sum + row.discountAmount, 0);
    const hours = redeemedRows
        .map((row) => (row.redeemedAt!.getTime() - row.issuedAt.getTime()) / 3600000)
        .filter((value) => Number.isFinite(value) && value >= 0);
    const without = ordersWithoutCode.reduce((sum, row) => sum + row.net, 0);
    return {
        issued,
        redeemed,
        redemptionRate: issued === 0 ? 0 : redeemed / issued,
        trueNetRevenue,
        discountCost,
        effectivePromoCost: trueNetRevenue === 0 ? 0 : discountCost / trueNetRevenue,
        aovWithCode: redeemed === 0 ? 0 : trueNetRevenue / redeemed,
        aovWithoutCode: ordersWithoutCode.length === 0 ? 0 : without / ordersWithoutCode.length,
        averageRedeemHours: hours.length === 0 ? null : hours.reduce((sum, value) => sum + value, 0) / hours.length,
    };
}
