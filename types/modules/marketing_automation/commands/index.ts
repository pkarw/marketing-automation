/**
 * Command registration entrypoint.
 *
 * Open Mercato discovers `commands/*.ts` at boot. This barrel re-imports every
 * handler module so a host that loads the folder through the module index still
 * registers the full CommandBus surface, including undo/ActionLog metadata.
 */
import "./campaigns.js";
import "./forms.js";
import "./lists.js";
import "./studio.js";
import "./segments.js";
import "./content-blocks.js";
import "./score-rules.js";
import "./inbound-hooks.js";
import "./watches.js";
import "./settings.js";
import "./holdouts.js";
import "./runs.js";
import "./approvals.js";
import "./brands.js";
import "./deliverability.js";
import "./drafts.js";
import "./invoice-guard.js";
import "./loyalty.js";
import "./quizzes.js";
import "./referrals.js";
import "./consent-gdpr.js";
import "./ad-sync.js";
import "./bandit.js";
import "./channels.js";
import "./demand.js";
import "./growth.js";
import "./operations.js";
import "./integrations.js";
import "./v011.js";
import "./v012.js";
import "./v100.js";
export {};
