"use client";
import { registerAiUiPart } from "@open-mercato/ui/ai";
import { BroadcastPreviewCard, CampaignPreviewCard, FormPreviewCard, SegmentPreviewCard, HoldoutLiftCard, ApprovalReviewCard, GrowthPlanCard, BanditReportCard, DeliverabilityPlanCard, AdSyncProposalCard, DnsDiagnosticsCard, ConnectorHealthCard, SdkExtensionsSummaryCard, ReadinessReportCard, DlqDiagnosisCard, TemplateDiffProposalCard, MigrationDryRunCard, PersonaSimulationCard, CircuitBreakerIncidentCard, ComplianceReadinessCard, PlaybookInstallCard, PlaybookRollbackCard, WhatsappHsmGuardCard, SlaAimdStatusCard, } from "../../components/ai/preview-cards.client.js";
let registered = false;
/** Idempotent: bundlers cannot drop this because callers invoke the function, not a side-effect import. */
export function ensureMarketingAiUiPartsRegistered(): void {
    if (registered)
        return;
    registered = true;
    registerAiUiPart('marketing_automation:campaign-preview-card', CampaignPreviewCard);
    registerAiUiPart('marketing_automation:broadcast-preview-card', BroadcastPreviewCard);
    registerAiUiPart('marketing_automation:form-preview-card', FormPreviewCard);
    registerAiUiPart('marketing_automation:segment-preview-card', SegmentPreviewCard);
    registerAiUiPart('marketing_automation:holdout_lift', HoldoutLiftCard);
    registerAiUiPart('marketing_automation:approval_review', ApprovalReviewCard);
    registerAiUiPart('marketing_automation:growth_plan', GrowthPlanCard);
    registerAiUiPart('marketing_automation:bandit_report', BanditReportCard);
    registerAiUiPart('marketing_automation:deliverability_plan', DeliverabilityPlanCard);
    registerAiUiPart('marketing_automation:ad_sync_proposal', AdSyncProposalCard);
    registerAiUiPart('marketing_automation:dns_diagnostics_card', DnsDiagnosticsCard);
    registerAiUiPart('marketing_automation:connector_health_card', ConnectorHealthCard);
    registerAiUiPart('marketing_automation:sdk_extensions_summary', SdkExtensionsSummaryCard);
    registerAiUiPart('marketing_automation:readiness_report', ReadinessReportCard);
    registerAiUiPart('marketing_automation:dlq_diagnosis', DlqDiagnosisCard);
    registerAiUiPart('marketing_automation:template_diff_proposal', TemplateDiffProposalCard);
    registerAiUiPart('marketing_automation:migration_dry_run', MigrationDryRunCard);
    registerAiUiPart('marketing_automation:persona_simulation', PersonaSimulationCard);
    registerAiUiPart('marketing_automation:circuit_breaker_incident', CircuitBreakerIncidentCard);
    registerAiUiPart('marketing_automation:compliance_readiness', ComplianceReadinessCard);
    registerAiUiPart('marketing_automation:playbook_install', PlaybookInstallCard);
    registerAiUiPart('marketing_automation:playbook_rollback', PlaybookRollbackCard);
    registerAiUiPart('marketing_automation:whatsapp_hsm_guard', WhatsappHsmGuardCard);
    registerAiUiPart('marketing_automation:sla_aimd_status', SlaAimdStatusCard);
}
