export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.runs.view'],
    pageTitle: 'Campaign Runs',
    pageTitleKey: 'marketing_automation.nav.runs',
    pageGroup: 'Marketing Automation',
    pageGroupKey: 'marketing_automation.nav.group',
    pageOrder: 20,
    icon: 'activity',
    breadcrumb: [
        { label: 'Marketing Automation', labelKey: 'marketing_automation.nav.group', href: '/backend/marketing' },
        { label: 'Runs', labelKey: 'marketing_automation.nav.runs' },
    ],
};
