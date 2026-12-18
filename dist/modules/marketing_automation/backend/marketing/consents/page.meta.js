export const metadata = {
    icon: 'mail',
    requireAuth: true,
    requireFeatures: ['marketing_automation.consent.manage', 'customers.people.view'],
    pageGroup: 'Marketing',
    pageGroupKey: 'marketing_automation.nav.group',
    pageTitle: 'Consent and suppression',
    pageTitleKey: 'marketing_automation.nav.tab.consents',
    navHidden: true,
    breadcrumb: [
        { label: 'Audiences', labelKey: 'marketing_automation.nav.audiences' },
        { label: 'Consent and suppression', labelKey: 'marketing_automation.nav.tab.consents' },
    ],
};
