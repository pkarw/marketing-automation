export const metadata = {
    icon: 'search',
    requireAuth: true,
    requireFeatures: ['marketing_automation.runs.view'],
    pageGroup: 'Marketing',
    pageGroupKey: 'marketing_automation.nav.group',
    pageTitle: 'Explain',
    pageTitleKey: 'marketing_automation.explain.title',
    navHidden: true,
    breadcrumb: [
        { label: 'Campaigns', labelKey: 'marketing_automation.list.title', href: '/backend/marketing/campaigns' },
        { label: 'Explain', labelKey: 'marketing_automation.explain.title' },
    ],
};
