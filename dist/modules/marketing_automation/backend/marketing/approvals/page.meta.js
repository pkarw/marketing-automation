export const metadata = {
    icon: 'check-circle',
    requireAuth: true,
    requireFeatures: ['marketing_automation.campaigns.view'],
    pageGroup: 'Marketing',
    pageGroupKey: 'marketing_automation.nav.group',
    pageTitle: 'Approvals',
    pageTitleKey: 'marketing_automation.approvals.queue.title',
    navHidden: true,
    breadcrumb: [
        { label: 'Campaigns', labelKey: 'marketing_automation.list.title' },
        { label: 'Approvals', labelKey: 'marketing_automation.approvals.queue.title' },
    ],
};
