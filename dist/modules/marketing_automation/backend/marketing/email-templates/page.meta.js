export const metadata = {
    icon: 'mail',
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageGroup: 'Marketing',
    pageGroupKey: 'marketing_automation.nav.group',
    pageTitle: 'Email templates',
    pageTitleKey: 'marketing_automation.nav.tab.emailTemplates',
    navHidden: true,
    breadcrumb: [
        { label: 'Content', labelKey: 'marketing_automation.nav.content', href: '/backend/marketing/content-blocks' },
        { label: 'Email templates', labelKey: 'marketing_automation.nav.tab.emailTemplates' },
    ],
};
