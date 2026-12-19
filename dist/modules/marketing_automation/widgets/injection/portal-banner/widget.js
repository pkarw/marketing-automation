import PortalBannerWidget from "./widget.client.js";
const widget = {
    metadata: {
        id: 'marketing_automation.injection.portal-banner',
        title: 'Marketing message',
        description: 'One prioritized portal message for the signed-in customer.',
        features: [],
        priority: 10,
        enabled: true,
    },
    Widget: PortalBannerWidget,
};
export default widget;
