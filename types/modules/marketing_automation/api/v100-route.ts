import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema, marketingRoute } from "./openapi.js";
export { resolveStaffScope } from "./v011-route.js";
export function v100OpenApi(doc: OpenApiRouteDoc): OpenApiRouteDoc {
    return marketingRoute(doc);
}
export const v100ReadMethod = {
    summary: 'Read',
    tags: ['Marketing Automation'],
    responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
    errors: [
        { status: 400, description: 'Error', schema: marketingErrorSchema },
        { status: 401, description: 'Error', schema: marketingErrorSchema },
        { status: 403, description: 'Error', schema: marketingErrorSchema },
        { status: 404, description: 'Error', schema: marketingErrorSchema },
    ],
};
export const v100WriteMethod = {
    ...v100ReadMethod,
    requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
};
