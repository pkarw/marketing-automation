export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    navHidden: true,
    pageTitle: 'Journey',
    pageTitleKey: 'marketing_automation.nav.tab.path',
    breadcrumb: [
        { label: 'Campaigns', labelKey: 'marketing_automation.list.title', href: '/backend/marketing/campaigns' },
        { label: 'Journey', labelKey: 'marketing_automation.nav.tab.path' },
    ],
};
