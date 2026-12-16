export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageTitle: 'Content Blocks',
    pageTitleKey: 'marketing_automation.nav.blocks',
    pageGroup: 'Marketing Automation',
    pageGroupKey: 'marketing_automation.nav.group',
    pageOrder: 60,
    icon: 'code',
    breadcrumb: [
        { label: 'Marketing Automation', labelKey: 'marketing_automation.nav.group', href: '/backend/marketing' },
        { label: 'Content Blocks', labelKey: 'marketing_automation.nav.blocks' },
    ],
};
