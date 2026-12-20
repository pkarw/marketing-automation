import { defineGuidedTours } from "@open-mercato/shared/lib/guided-tours/tour-definition";
export const guidedTours = defineGuidedTours([
    {
        id: 'marketing_automation.channel-setup',
        version: 1,
        titleKey: 'marketing_automation.tours.channelSetup.title',
        requiredFeatures: ['marketing_automation.integrations.view', 'marketing_automation.integrations.manage'],
        autoStart: false,
        steps: [
            { key: 'pick-provider', anchor: 'marketing_automation.channels.provider-grid', route: '/backend/marketing/channels', placement: 'bottom', titleKey: 'marketing_automation.tours.channelSetup.pickProvider.title', bodyKey: 'marketing_automation.tours.channelSetup.pickProvider.body', advanceOn: { type: 'click' } },
            { key: 'save-credentials', anchor: 'marketing_automation.channels.credentials-form', route: '/backend/marketing/channels', placement: 'left', titleKey: 'marketing_automation.tours.channelSetup.saveCredentials.title', bodyKey: 'marketing_automation.tours.channelSetup.saveCredentials.body', advanceOn: { type: 'next' } },
            { key: 'verify-dns', anchor: 'marketing_automation.channels.dns-checker', route: '/backend/marketing/channels', placement: 'left', titleKey: 'marketing_automation.tours.channelSetup.verifyDns.title', bodyKey: 'marketing_automation.tours.channelSetup.verifyDns.body', advanceOn: { type: 'next' } },
            { key: 'set-default', anchor: 'marketing_automation.channels.default-toggle', route: '/backend/marketing/channels', placement: 'top', titleKey: 'marketing_automation.tours.channelSetup.setDefault.title', bodyKey: 'marketing_automation.tours.channelSetup.setDefault.body', advanceOn: { type: 'next' } },
            { key: 'send-test', anchor: 'marketing_automation.channels.test-send-button', route: '/backend/marketing/channels', placement: 'bottom', titleKey: 'marketing_automation.tours.channelSetup.sendTest.title', bodyKey: 'marketing_automation.tours.channelSetup.sendTest.body', advanceOn: { type: 'click' } },
        ],
    },
    {
        id: 'marketing_automation.segments',
        version: 1,
        titleKey: 'marketing_automation.tours.segments.title',
        requiredFeatures: ['marketing_automation.campaigns.view', 'marketing_automation.campaigns.manage'],
        autoStart: false,
        steps: [
            { key: 'create-segment', anchor: 'marketing_automation.segments.create-button', route: '/backend/marketing/segments', placement: 'bottom', titleKey: 'marketing_automation.tours.segments.create.title', bodyKey: 'marketing_automation.tours.segments.create.body', advanceOn: { type: 'click' } },
            { key: 'build-rules', anchor: 'marketing_automation.segments.rule-builder', route: '/backend/marketing/segments', placement: 'right', titleKey: 'marketing_automation.tours.segments.rules.title', bodyKey: 'marketing_automation.tours.segments.rules.body', advanceOn: { type: 'next' } },
            { key: 'consent-filter', anchor: 'marketing_automation.segments.consent-guard', route: '/backend/marketing/segments', placement: 'bottom', titleKey: 'marketing_automation.tours.segments.consent.title', bodyKey: 'marketing_automation.tours.segments.consent.body', advanceOn: { type: 'next' } },
            { key: 'preview-count', anchor: 'marketing_automation.segments.live-preview', route: '/backend/marketing/segments', placement: 'left', titleKey: 'marketing_automation.tours.segments.preview.title', bodyKey: 'marketing_automation.tours.segments.preview.body', advanceOn: { type: 'next' } },
        ],
    },
    {
        id: 'marketing_automation.campaigns-journey',
        version: 1,
        titleKey: 'marketing_automation.tours.campaignsJourney.title',
        requiredFeatures: ['marketing_automation.campaigns.view', 'marketing_automation.campaigns.manage'],
        autoStart: false,
        steps: [
            { key: 'open-campaign', anchor: 'marketing_automation.campaigns.create-or-open', route: '/backend/marketing/campaigns', placement: 'bottom', titleKey: 'marketing_automation.tours.campaignsJourney.open.title', bodyKey: 'marketing_automation.tours.campaignsJourney.open.body', advanceOn: { type: 'route', route: '/backend/marketing/campaigns/:id' } },
            { key: 'configure-trigger', anchor: 'marketing_automation.journey.trigger-node', route: '/backend/marketing/campaigns/:id', placement: 'right', titleKey: 'marketing_automation.tours.campaignsJourney.trigger.title', bodyKey: 'marketing_automation.tours.campaignsJourney.trigger.body', advanceOn: { type: 'next' } },
            { key: 'add-branch-step', anchor: 'marketing_automation.journey.step-palette', route: '/backend/marketing/campaigns/:id', placement: 'right', titleKey: 'marketing_automation.tours.campaignsJourney.palette.title', bodyKey: 'marketing_automation.tours.campaignsJourney.palette.body', advanceOn: { type: 'next' } },
            { key: 'smart-guard', anchor: 'marketing_automation.journey.guardrails-bar', route: '/backend/marketing/campaigns/:id', placement: 'bottom', titleKey: 'marketing_automation.tours.campaignsJourney.guardrails.title', bodyKey: 'marketing_automation.tours.campaignsJourney.guardrails.body', advanceOn: { type: 'next' } },
            { key: 'shadow-and-publish', anchor: 'marketing_automation.journey.publish-controls', route: '/backend/marketing/campaigns/:id', placement: 'bottom', titleKey: 'marketing_automation.tours.campaignsJourney.publish.title', bodyKey: 'marketing_automation.tours.campaignsJourney.publish.body', advanceOn: { type: 'next' } },
        ],
    },
    {
        id: 'marketing_automation.email-studio',
        version: 1,
        titleKey: 'marketing_automation.tours.emailStudio.title',
        requiredFeatures: ['marketing_automation.campaigns.view', 'marketing_automation.campaigns.manage'],
        autoStart: false,
        steps: [
            { key: 'open-template', anchor: 'marketing_automation.templates.list-or-create', route: '/backend/marketing/email-templates', placement: 'bottom', titleKey: 'marketing_automation.tours.emailStudio.open.title', bodyKey: 'marketing_automation.tours.emailStudio.open.body', advanceOn: { type: 'route', route: '/backend/marketing/email-templates/:id' } },
            { key: 'blocks-palette', anchor: 'marketing_automation.studio.blocks-palette', route: '/backend/marketing/email-templates/:id', placement: 'right', titleKey: 'marketing_automation.tours.emailStudio.blocks.title', bodyKey: 'marketing_automation.tours.emailStudio.blocks.body', advanceOn: { type: 'next' } },
            { key: 'variable-picker', anchor: 'marketing_automation.studio.variable-picker', route: '/backend/marketing/email-templates/:id', placement: 'left', titleKey: 'marketing_automation.tours.emailStudio.variables.title', bodyKey: 'marketing_automation.tours.emailStudio.variables.body', advanceOn: { type: 'next' } },
            { key: 'persona-preview', anchor: 'marketing_automation.studio.persona-preview', route: '/backend/marketing/email-templates/:id', placement: 'bottom', titleKey: 'marketing_automation.tours.emailStudio.preview.title', bodyKey: 'marketing_automation.tours.emailStudio.preview.body', advanceOn: { type: 'next' } },
            { key: 'version-history', anchor: 'marketing_automation.studio.version-history', route: '/backend/marketing/email-templates/:id', placement: 'left', titleKey: 'marketing_automation.tours.emailStudio.versions.title', bodyKey: 'marketing_automation.tours.emailStudio.versions.body', advanceOn: { type: 'next' } },
        ],
    },
    {
        id: 'marketing_automation.privacy-undo',
        version: 1,
        titleKey: 'marketing_automation.tours.privacyUndo.title',
        requiredFeatures: ['marketing_automation.consent.manage'],
        autoStart: false,
        steps: [
            { key: 'consent-matrix', anchor: 'marketing_automation.consents.status-table', route: '/backend/marketing/consents', placement: 'bottom', titleKey: 'marketing_automation.tours.privacyUndo.consents.title', bodyKey: 'marketing_automation.tours.privacyUndo.consents.body', advanceOn: { type: 'next' } },
            { key: 'actionlog-undo', anchor: 'marketing_automation.consents.undo-banner-area', route: '/backend/marketing/consents', placement: 'top', titleKey: 'marketing_automation.tours.privacyUndo.undo.title', bodyKey: 'marketing_automation.tours.privacyUndo.undo.body', advanceOn: { type: 'next' } },
            { key: 'open-compliance', anchor: 'marketing_automation.privacy.compliance-tab', route: '/backend/marketing/consents', placement: 'bottom', titleKey: 'marketing_automation.tours.privacyUndo.openCompliance.title', bodyKey: 'marketing_automation.tours.privacyUndo.openCompliance.body', advanceOn: { type: 'route', route: '/backend/marketing/privacy-compliance' } },
            { key: 'export-evidence', anchor: 'marketing_automation.privacy.audit-export-button', route: '/backend/marketing/privacy-compliance', placement: 'left', titleKey: 'marketing_automation.tours.privacyUndo.export.title', bodyKey: 'marketing_automation.tours.privacyUndo.export.body', advanceOn: { type: 'next' } },
        ],
    },
]);
export default guidedTours;
