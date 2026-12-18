export const metadata = {
    icon: 'palette',
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageGroup: 'Marketing',
    pageGroupKey: 'marketing_automation.nav.group',
    pageTitle: 'Brand kit',
    pageTitleKey: 'marketing_automation.nav.tab.brandKit',
    navHidden: true,
    breadcrumb: [
        { label: 'Content', labelKey: 'marketing_automation.nav.content', href: '/backend/marketing/content-blocks' },
        { label: 'Brand kit', labelKey: 'marketing_automation.nav.tab.brandKit' },
    ],
};
