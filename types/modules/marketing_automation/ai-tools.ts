/**
 * Module-root AI tool contribution.
 *
 * The generator walks every module for a top-level `ai-tools.ts` and takes the default/`aiTools` export;
 * `ai-tools.generated.ts` is then loaded by the ai-assistant tool loader, which registers each tool
 * through `registerMcpTool`. That one registry serves both the MCP server (external agents) and the
 * in-app chat runtime, so these tools need no UI of their own.
 *
 * Requires `yarn generate` to be discovered.
 */
import marketingAuthoringAiTools from "./ai-tools/authoring-pack.js";
import { marketingGrowthAiTools } from "./ai-tools/growth-pack.js";
import { marketingAnalyticsAiTools } from "./ai-tools/analytics-pack.js";
import { marketingCommerceAiTools } from "./ai-tools/commerce-pack.js";
import { marketingEnterpriseAiTools } from "./ai-tools/enterprise-pack.js";
import { marketingStrategistAiTools } from "./ai-tools/strategist-pack.js";
import { marketingV090AiTools } from "./ai-tools/v090-pack.js";
import { marketingV100AiTools } from "./ai-tools/v100-pack.js";
import { marketingV110AiTools } from "./ai-tools/v110-pack.js";
import { marketingV120AiTools } from "./ai-tools/v120-pack.js";
import { marketingV1GaAiTools } from "./ai-tools/v1ga-pack.js";
import type { MarketingAiToolDefinition } from "./ai-tools/types.js";
export const aiTools = [
    ...marketingAuthoringAiTools,
    ...marketingGrowthAiTools,
    ...marketingAnalyticsAiTools,
    ...marketingCommerceAiTools,
    ...marketingEnterpriseAiTools,
    ...marketingStrategistAiTools,
    ...marketingV090AiTools,
    ...marketingV100AiTools,
    ...marketingV110AiTools,
    ...marketingV120AiTools,
    ...marketingV1GaAiTools,
] as MarketingAiToolDefinition[];
export default aiTools;
