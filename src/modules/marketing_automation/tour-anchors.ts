import { defineTourAnchors } from '@open-mercato/shared/lib/guided-tours/registry'

export const tourAnchors = defineTourAnchors([
  { id: 'marketing_automation.channels.provider-grid', description: 'Email and SMS provider cards', routes: ['/backend/marketing/channels'] },
  { id: 'marketing_automation.channels.credentials-form', description: 'Provider API key form', routes: ['/backend/marketing/channels'] },
  { id: 'marketing_automation.channels.dns-checker', description: 'SPF DKIM DMARC checker', routes: ['/backend/marketing/channels'] },
  { id: 'marketing_automation.channels.default-toggle', description: 'Default channel toggle', routes: ['/backend/marketing/channels'] },
  { id: 'marketing_automation.channels.test-send-button', description: 'Send a test message', routes: ['/backend/marketing/channels'] },
  { id: 'marketing_automation.segments.create-button', description: 'Create a segment', routes: ['/backend/marketing/segments'] },
  { id: 'marketing_automation.segments.rule-builder', description: 'ERP CRM RFM rule builder', routes: ['/backend/marketing/segments'] },
  { id: 'marketing_automation.segments.consent-guard', description: 'Consent guard for segments', routes: ['/backend/marketing/segments'] },
  { id: 'marketing_automation.segments.live-preview', description: 'Live segment count preview', routes: ['/backend/marketing/segments'] },
  { id: 'marketing_automation.campaigns.create-or-open', description: 'Create or open a campaign', routes: ['/backend/marketing/campaigns'] },
  { id: 'marketing_automation.journey.trigger-node', description: 'Journey trigger node', routes: ['/backend/marketing/campaigns/:id'] },
  { id: 'marketing_automation.journey.step-palette', description: 'Journey step palette', routes: ['/backend/marketing/campaigns/:id'] },
  { id: 'marketing_automation.journey.guardrails-bar', description: 'Quiet hours and frequency cap', routes: ['/backend/marketing/campaigns/:id'] },
  { id: 'marketing_automation.journey.publish-controls', description: 'Shadow mode and publish', routes: ['/backend/marketing/campaigns/:id'] },
  { id: 'marketing_automation.templates.list-or-create', description: 'Email template list or create', routes: ['/backend/marketing/email-templates'] },
  { id: 'marketing_automation.studio.blocks-palette', description: 'Email Studio block palette', routes: ['/backend/marketing/email-templates/:id'] },
  { id: 'marketing_automation.studio.variable-picker', description: 'Personalization variable picker', routes: ['/backend/marketing/email-templates/:id'] },
  { id: 'marketing_automation.studio.persona-preview', description: 'Desktop mobile persona preview', routes: ['/backend/marketing/email-templates/:id'] },
  { id: 'marketing_automation.studio.version-history', description: 'Template version history', routes: ['/backend/marketing/email-templates/:id'] },
  { id: 'marketing_automation.consents.status-table', description: 'Consent and suppression table', routes: ['/backend/marketing/consents'] },
  { id: 'marketing_automation.consents.undo-banner-area', description: 'ActionLog undo area', routes: ['/backend/marketing/consents'] },
  { id: 'marketing_automation.privacy.compliance-tab', description: 'Privacy and compliance shortcut', routes: ['/backend/marketing/consents'] },
  { id: 'marketing_automation.privacy.audit-export-button', description: 'Export GDPR audit pack', routes: ['/backend/marketing/privacy-compliance'] },
])

export default tourAnchors
