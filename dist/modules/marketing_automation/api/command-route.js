import { NextResponse } from "next/server";
import { serializeOperationMetadata } from "@open-mercato/shared/lib/commands/operationMetadata";
import { runRouteMutationGuards, } from "@open-mercato/shared/lib/crud/route-mutation-guard";
import { markPrimarySticky } from "@open-mercato/shared/lib/db/read-routing";
import { buildRequestCommandContext, commandErrorResponse } from "./shared.js";
export function attachOperationHeader(response, logEntry) {
    if (!logEntry || typeof logEntry !== 'object')
        return response;
    const entry = logEntry;
    if (typeof entry.id !== 'string' || typeof entry.undoToken !== 'string' || typeof entry.commandId !== 'string') {
        return response;
    }
    const executedAt = entry.createdAt instanceof Date
        ? entry.createdAt.toISOString()
        : (typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString());
    response.headers.set('x-om-operation', serializeOperationMetadata({
        id: entry.id,
        undoToken: entry.undoToken,
        commandId: entry.commandId,
        actionLabel: typeof entry.actionLabel === 'string' ? entry.actionLabel : null,
        resourceKind: typeof entry.resourceKind === 'string' ? entry.resourceKind : null,
        resourceId: typeof entry.resourceId === 'string' ? entry.resourceId : null,
        executedAt,
    }));
    return response;
}
export function commandJsonResponse(body, status, logEntry) {
    try {
        markPrimarySticky();
    }
    catch {
        // Read-routing is optional on hosts that have not enabled replicas.
    }
    return attachOperationHeader(NextResponse.json(body, { status }), logEntry);
}
export async function executeMarketingCommand(opts) {
    const organizationId = opts.auth.orgId ?? null;
    const guard = await runRouteMutationGuards({
        container: opts.container,
        req: opts.req,
        auth: {
            userId: opts.auth.sub,
            tenantId: opts.auth.tenantId ?? '',
            organizationId,
        },
        input: {
            resourceKind: opts.resourceKind,
            resourceId: opts.resourceId ?? null,
            operation: opts.operation,
            mutationPayload: opts.mutationPayload ?? (opts.input && typeof opts.input === 'object'
                ? opts.input
                : null),
        },
    });
    if (!guard.ok) {
        return { response: NextResponse.json(guard.errorBody, { status: guard.errorStatus }) };
    }
    const commandBus = opts.container.resolve('commandBus');
    try {
        const executed = await commandBus.execute(opts.commandId, {
            input: opts.input,
            ctx: buildRequestCommandContext(opts.container, opts.auth, opts.req),
        });
        await guard.runAfterSuccess(typeof executed.result?.id === 'string'
            ? executed.result.id
            : (opts.resourceId ?? undefined));
        try {
            markPrimarySticky();
        }
        catch {
            // Read-routing is optional on hosts that have not enabled replicas.
        }
        return { result: executed.result, logEntry: executed.logEntry };
    }
    catch (error) {
        return { response: commandErrorResponse(error) };
    }
}
