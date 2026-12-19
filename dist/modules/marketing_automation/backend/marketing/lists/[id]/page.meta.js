export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    navHidden: true,
    breadcrumb: [
        { label: 'Audiences', labelKey: 'marketing_automation.nav.audiences' },
        { label: 'Static lists', labelKey: 'marketing_automation.nav.tab.lists' },
        { label: 'List', labelKey: 'marketing_automation.lists.detail' },
    ],
};
