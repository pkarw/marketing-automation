import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema, marketingRoute } from "./openapi.js";
export { resolveStaffScope } from "./v011-route.js";
export function v012OpenApi(doc) {
    return marketingRoute(doc);
}
export const v012ReadMethod = {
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
export const v012WriteMethod = {
    ...v012ReadMethod,
    requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
};
