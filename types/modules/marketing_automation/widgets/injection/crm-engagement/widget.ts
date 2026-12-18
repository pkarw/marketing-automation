import type { InjectionWidgetModule } from "@open-mercato/shared/modules/widgets/injection";
import CrmEngagementWidget from "./widget.client.js";
const widget: InjectionWidgetModule<Record<string, unknown>, Record<string, unknown>> = {
    metadata: {
        id: 'marketing_automation.injection.crm-engagement',
        title: 'Marketing',
        description: 'Journeys, consent and recent messages for this CRM record.',
        features: ['marketing_automation.runs.view'],
        priority: 20,
        enabled: true,
    },
    Widget: CrmEngagementWidget,
};
export default widget;
