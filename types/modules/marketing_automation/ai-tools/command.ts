import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { buildCampaignCommandContext } from "../lib/command-context.js";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
type ToolContext = Parameters<MarketingAiToolDefinition['handler']>[1];
/**
 * AI/MCP tools mutate through CommandBus only.
 *
 * Scope travels on the input because `buildCampaignCommandContext` is a system actor
 * (`auth: null`), matching campaign/list/form authoring tools from earlier phases.
 */
export async function executeAiToolCommand<TResult>(context: ToolContext, commandId: string, input: Record<string, unknown>): Promise<TResult> {
    const scope = requireToolScope(context);
    const commandBus = context.container.resolve<CommandBus>('commandBus');
    const { result } = await commandBus.execute<Record<string, unknown>, TResult>(commandId, {
        input: { ...input, tenantId: scope.tenantId, organizationId: scope.organizationId },
        ctx: buildCampaignCommandContext(context.container, scope),
    });
    return result;
}
