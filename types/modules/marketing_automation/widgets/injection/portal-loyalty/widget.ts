import type { InjectionWidgetModule } from "@open-mercato/shared/modules/widgets/injection";
import PortalLoyaltyWidget from "./widget.client.js";
const widget: InjectionWidgetModule<Record<string, unknown>, Record<string, unknown>> = {
    metadata: {
        id: 'marketing_automation.injection.portal-loyalty',
        title: 'Loyalty',
        description: 'Points balance, VIP progress and referral link.',
        features: [],
        priority: 15,
        enabled: true,
    },
    Widget: PortalLoyaltyWidget,
};
export default widget;
