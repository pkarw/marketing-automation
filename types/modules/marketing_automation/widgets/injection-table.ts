import type { ModuleInjectionTable } from "@open-mercato/shared/modules/widgets/injection";
/**
 * Marketing tab on the CRM person, company and deal cards.
 *
 * Same spots the workflows module uses. `kind: 'tab'` and a positive priority place the tab
 * with the host's own tabs. The widget reads `resourceKind` and `resourceId` from the host context.
 */
const marketingTab = {
    widgetId: 'marketing_automation.injection.crm-engagement',
    kind: 'tab' as const,
    groupId: 'marketing',
    groupLabel: 'marketing_automation.crmWidget.tabLabel',
    icon: 'megaphone',
    priority: 20,
};
export const injectionTable: ModuleInjectionTable = {
    'detail:customers.person:tabs': [marketingTab],
    'detail:customers.company:tabs': [marketingTab],
    'detail:customers.deal:tabs': [marketingTab],
};
export default injectionTable;
