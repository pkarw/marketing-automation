import { buildCampaignCommandContext } from "../lib/command-context.js";
import { requireToolScope } from "./types.js";
/**
 * AI/MCP tools mutate through CommandBus only.
 *
 * Scope travels on the input because `buildCampaignCommandContext` is a system actor
 * (`auth: null`), matching campaign/list/form authoring tools from earlier phases.
 */
export async function executeAiToolCommand(context, commandId, input) {
    const scope = requireToolScope(context);
    const commandBus = context.container.resolve('commandBus');
    const { result } = await commandBus.execute(commandId, {
        input: { ...input, tenantId: scope.tenantId, organizationId: scope.organizationId },
        ctx: buildCampaignCommandContext(context.container, scope),
    });
    return result;
}
