export const metadata = {
    icon: 'bar-chart',
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageGroup: 'Marketing',
    pageGroupKey: 'marketing_automation.nav.group',
    pageTitle: 'Broadcast results',
    pageTitleKey: 'marketing_automation.broadcast.results',
    navHidden: true,
    breadcrumb: [
        { label: 'Campaigns', labelKey: 'marketing_automation.list.title', href: '/backend/marketing/campaigns?tab=broadcasts' },
        { label: 'Results', labelKey: 'marketing_automation.broadcast.results' },
    ],
};
