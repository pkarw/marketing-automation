import PortalLoyaltyHistoryWidget from "./widget.client.js";
const widget = {
    metadata: {
        id: 'marketing_automation.injection.portal-loyalty-history',
        title: 'Loyalty history',
        description: 'Points ledger, coupons and referral status.',
        features: [],
        priority: 30,
        enabled: true,
    },
    Widget: PortalLoyaltyHistoryWidget,
};
export default widget;
