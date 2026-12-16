export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageTitle: 'Audience Segments',
    pageTitleKey: 'marketing_automation.nav.segments',
    pageGroup: 'Marketing Automation',
    pageGroupKey: 'marketing_automation.nav.group',
    pageOrder: 40,
    icon: 'users',
    breadcrumb: [
        { label: 'Marketing Automation', labelKey: 'marketing_automation.nav.group', href: '/backend/marketing' },
        { label: 'Segments', labelKey: 'marketing_automation.nav.segments' },
    ],
};
