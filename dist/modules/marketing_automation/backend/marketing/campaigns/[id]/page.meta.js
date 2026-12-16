export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageTitle: 'Campaign Journey Editor',
    pageTitleKey: 'marketing_automation.canvas.title',
    pageGroup: 'Marketing Automation',
    pageGroupKey: 'marketing_automation.nav.group',
    icon: 'workflow',
    breadcrumb: [
        { label: 'Marketing Automation', labelKey: 'marketing_automation.nav.group', href: '/backend/marketing' },
        { label: 'Campaigns', labelKey: 'marketing_automation.nav.campaigns', href: '/backend/marketing' },
        { label: 'Journey Editor', labelKey: 'marketing_automation.canvas.title' },
    ],
};
