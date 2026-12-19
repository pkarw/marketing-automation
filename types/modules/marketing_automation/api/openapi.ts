import { z } from "zod";
import type { OpenApiMethodDoc, OpenApiResponseDoc, OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
/**
 * Shared OpenAPI fragments for marketing_automation routes.
 *
 * Kept import-light: Zod plus the OpenAPI types only. Route files stay the source of
 * truth for method-specific summaries; this module only standardises the shapes the
 * Open Mercato generator actually reads (`methods`, `responses[]`, `errors[]`).
 */
export const marketingErrorSchema = z.object({
    error: z.string(),
    code: z.string().optional(),
});
export const marketingJsonResponseSchema = z.record(z.string(), z.unknown());
export const marketingJsonBodySchema = z.record(z.string(), z.unknown());
export const marketingPageQuerySchema = z.object({
    page: z.string().optional(),
    pageSize: z.string().optional(),
});
export const marketingIdParamsSchema = z.object({
    id: z.string().uuid(),
});
export function marketingErrors(statuses: number[]): OpenApiResponseDoc[] {
    const descriptions: Record<number, string> = {
        400: 'Invalid request',
        401: 'Unauthorized',
        403: 'Forbidden',
        404: 'Not found',
        409: 'Conflict',
        429: 'Too many requests',
    };
    return statuses.map((status) => ({
        status,
        description: descriptions[status] ?? 'Error',
        schema: marketingErrorSchema,
    }));
}
export function marketingMethod(doc: OpenApiMethodDoc): OpenApiMethodDoc {
    return {
        tags: ['Marketing Automation'],
        ...doc,
    };
}
export function marketingRoute(doc: OpenApiRouteDoc): OpenApiRouteDoc {
    return {
        tag: 'Marketing Automation',
        ...doc,
    };
}
