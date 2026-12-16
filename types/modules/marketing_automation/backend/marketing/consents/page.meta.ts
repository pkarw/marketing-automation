export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.runs.view'],
    pageTitle: 'Marketing Consents',
    pageTitleKey: 'marketing_automation.nav.consents',
    pageGroup: 'Marketing Automation',
    pageGroupKey: 'marketing_automation.nav.group',
    pageOrder: 30,
    icon: 'shield-check',
    breadcrumb: [
        { label: 'Marketing Automation', labelKey: 'marketing_automation.nav.group', href: '/backend/marketing' },
        { label: 'Consents', labelKey: 'marketing_automation.nav.consents' },
    ],
};
