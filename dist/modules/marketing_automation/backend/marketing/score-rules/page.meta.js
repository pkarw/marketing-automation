export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageTitle: 'Lead Score Rules',
    pageTitleKey: 'marketing_automation.nav.scoreRules',
    pageGroup: 'Marketing Automation',
    pageGroupKey: 'marketing_automation.nav.group',
    pageOrder: 50,
    icon: 'trophy',
    breadcrumb: [
        { label: 'Marketing Automation', labelKey: 'marketing_automation.nav.group', href: '/backend/marketing' },
        { label: 'Score Rules', labelKey: 'marketing_automation.nav.scoreRules' },
    ],
};
