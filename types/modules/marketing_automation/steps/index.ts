import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
import { addPointsStep } from "./add-points.js";
import { npsSurveyStep } from "./nps-survey.js";
import { addTagStep } from "./add-tag.js";
import { notifyStep } from "./notify.js";
import { sendSignalStep } from "./send-signal.js";
import { assignOwnerStep } from "./assign-owner.js";
import { issueReferralCodeStep } from "./issue-referral-code.js";
import { sendEmailStep } from "./send-email.js";
import { ifElseStep } from "./if-else.js";
import { splitStep } from "./split.js";
import { waitForEventStep } from "./wait-for-event.js";
import { waitStep } from "./wait.js";
import { createDealStep } from "./create-deal.js";
import { createTaskStep } from "./create-task.js";
import { addNoteStep } from "./add-note.js";
import { httpWebhookStep } from "./http-webhook.js";
import { sendSmsStep } from "./send-sms.js";
import { issuePromotionCodeStep } from "./issue-promotion-code.js";
import { sendPortalMessageStep } from "./send-portal-message.js";
import { notifyStaffPushStep } from "./notify-staff-push.js";
import { notifySlackStep } from "./notify-slack.js";
import { notifyTeamsStep } from "./notify-teams.js";
import { sendWhatsappStep } from "./send-whatsapp.js";
import { sendWebPushStep } from "./send-web-push.js";
/** Step types this module ships. Other modules add their own through the registry. */
export const builtInSteps: StepHandler<StepDeps>[] = [
    waitStep,
    waitForEventStep,
    ifElseStep,
    splitStep,
    addTagStep,
    addPointsStep,
    sendEmailStep,
    npsSurveyStep,
    issueReferralCodeStep,
    assignOwnerStep,
    notifyStep,
    sendSignalStep,
    createDealStep,
    createTaskStep,
    addNoteStep,
    httpWebhookStep,
    sendSmsStep,
    issuePromotionCodeStep,
    sendPortalMessageStep,
    notifyStaffPushStep,
    notifySlackStep,
    notifyTeamsStep,
    sendWhatsappStep,
    sendWebPushStep,
];
export { addPointsStep, addTagStep, assignOwnerStep, issueReferralCodeStep, notifyStep, npsSurveyStep, sendEmailStep, sendSignalStep, ifElseStep, splitStep, waitForEventStep, waitStep, };
