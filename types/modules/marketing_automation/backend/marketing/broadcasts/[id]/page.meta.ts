export const metadata = {
    icon: 'megaphone',
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageGroup: 'Marketing',
    pageGroupKey: 'marketing_automation.nav.group',
    pageTitle: 'Broadcast',
    pageTitleKey: 'marketing_automation.broadcast.edit',
    navHidden: true,
    breadcrumb: [
        { label: 'Campaigns', labelKey: 'marketing_automation.list.title', href: '/backend/marketing/campaigns?tab=broadcasts' },
        { label: 'Broadcast', labelKey: 'marketing_automation.broadcast.edit' },
    ],
};
