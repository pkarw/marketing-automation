export const metadata = {
    icon: 'clock',
    requireAuth: true,
    requireFeatures: ['marketing_automation.runs.view'],
    pageGroup: 'Marketing',
    pageGroupKey: 'marketing_automation.nav.group',
    pageTitle: 'Background jobs',
    pageTitleKey: 'marketing_automation.jobs.title',
    navHidden: true,
    breadcrumb: [
        { label: 'Settings', labelKey: 'marketing_automation.nav.settings' },
        { label: 'Diagnostics', labelKey: 'marketing_automation.nav.tab.diagnostics' },
    ],
};
