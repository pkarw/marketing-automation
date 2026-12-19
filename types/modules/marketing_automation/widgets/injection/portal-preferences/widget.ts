import type { InjectionWidgetModule } from "@open-mercato/shared/modules/widgets/injection";
import PortalPreferencesWidget from "./widget.client.js";
const widget: InjectionWidgetModule<Record<string, unknown>, Record<string, unknown>> = {
    metadata: {
        id: 'marketing_automation.injection.portal-preferences',
        title: 'Communication preferences',
        description: 'Self-service consent, topics and a 30-day snooze.',
        features: [],
        priority: 20,
        enabled: true,
    },
    Widget: PortalPreferencesWidget,
};
export default widget;
