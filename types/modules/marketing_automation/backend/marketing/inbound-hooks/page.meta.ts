export const metadata = {
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageTitle: 'Inbound Webhooks',
    pageTitleKey: 'marketing_automation.nav.hooks',
    pageGroup: 'Marketing Automation',
    pageGroupKey: 'marketing_automation.nav.group',
    pageOrder: 70,
    icon: 'webhook',
    breadcrumb: [
        { label: 'Marketing Automation', labelKey: 'marketing_automation.nav.group', href: '/backend/marketing' },
        { label: 'Inbound Hooks', labelKey: 'marketing_automation.nav.hooks' },
    ],
};
