import { NextResponse } from "next/server";
import type { AwilixContainer } from "awilix";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import type { AuthContext } from "@open-mercato/shared/lib/auth/server";
import { serializeOperationMetadata } from "@open-mercato/shared/lib/commands/operationMetadata";
import { runRouteMutationGuards, type RouteMutationGuardOperation, } from "@open-mercato/shared/lib/crud/route-mutation-guard";
import { markPrimarySticky } from "@open-mercato/shared/lib/db/read-routing";
import { buildRequestCommandContext, commandErrorResponse } from "./shared.js";
export function attachOperationHeader(response: NextResponse, logEntry: unknown): NextResponse {
    if (!logEntry || typeof logEntry !== 'object')
        return response;
    const entry = logEntry as {
        id?: unknown;
        undoToken?: unknown;
        commandId?: unknown;
        actionLabel?: unknown;
        resourceKind?: unknown;
        resourceId?: unknown;
        createdAt?: unknown;
    };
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
export function commandJsonResponse(body: unknown, status: number, logEntry: unknown): NextResponse {
    try {
        markPrimarySticky();
    }
    catch {
        // Read-routing is optional on hosts that have not enabled replicas.
    }
    return attachOperationHeader(NextResponse.json(body, { status }), logEntry);
}
export async function executeMarketingCommand<TResult>(opts: {
    req: Request;
    container: AwilixContainer;
    auth: NonNullable<AuthContext>;
    commandId: string;
    input: unknown;
    resourceKind: string;
    resourceId?: string | null;
    operation: RouteMutationGuardOperation;
    mutationPayload?: Record<string, unknown> | null;
}): Promise<{
    result: TResult;
    logEntry: unknown;
} | {
    response: NextResponse;
}> {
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
                ? opts.input as Record<string, unknown>
                : null),
        },
    });
    if (!guard.ok) {
        return { response: NextResponse.json(guard.errorBody, { status: guard.errorStatus }) };
    }
    const commandBus = opts.container.resolve<CommandBus>('commandBus');
    try {
        const executed = await commandBus.execute<unknown, TResult>(opts.commandId, {
            input: opts.input,
            ctx: buildRequestCommandContext(opts.container, opts.auth, opts.req),
        });
        await guard.runAfterSuccess(typeof (executed.result as {
            id?: unknown;
        } | null)?.id === 'string'
            ? (executed.result as {
                id: string;
            }).id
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
