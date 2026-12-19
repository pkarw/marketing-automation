import { z } from "zod";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { interpolate } from "../lib/interpolate.js";
import { subjectHasOpenDeal } from "../lib/crm/deal-read.js";
import { analyzeSms } from "../lib/engine/sms-segments.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
const paramsSchema = z.object({
    body: z.string().min(1).max(1000),
});
export const sendSmsStep: StepHandler<StepDeps> = {
    type: 'send_sms',
    labelKey: 'marketing_automation.step.send_sms.label',
    descriptionKey: 'marketing_automation.step.send_sms.description',
    icon: 'message',
    channel: 'sms',
    paramsSchema,
    uiFields: [
        { name: 'body', kind: 'textarea', labelKey: 'marketing_automation.step.send_sms.param.body', required: true },
    ],
    async execute(ctx, rawParams, deps) {
        const params = paramsSchema.parse(rawParams);
        if (!ctx.subjectEntityId)
            return { status: 'skipped', detail: 'no subject for sms' };
        if (await subjectHasOpenDeal(deps.em, ctx.subjectEntityId, deps.scope).catch(() => false)) {
            return { status: 'skipped', detail: 'open active deal' };
        }
        const entity = await findOneWithDecryption(deps.em, CustomerEntity, {
            id: ctx.subjectEntityId,
            tenantId: deps.scope.tenantId,
            organizationId: deps.scope.organizationId,
            deletedAt: null,
        }, undefined, deps.scope);
        const phone = entity?.primaryPhone?.trim();
        if (!phone)
            return { status: 'skipped', detail: 'no phone number' };
        const body = interpolate(params.body, { trigger: ctx }, 'text');
        const shape = analyzeSms(body);
        const sid = process.env.OM_MARKETING_SMS_ACCOUNT_SID;
        const token = process.env.OM_MARKETING_SMS_AUTH_TOKEN;
        const from = process.env.OM_MARKETING_SMS_FROM;
        if (!sid || !token || !from) {
            return { status: 'done', detail: `sms dry-run ${shape.encoding} ${shape.segments}` };
        }
        const { fetchPublicHttp } = await import("../lib/safe-fetch.js");
        const response = await fetchPublicHttp(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
            method: 'POST',
            headers: {
                authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
                'content-type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({ To: phone, From: from, Body: body }).toString(),
            httpsOnly: true,
        });
        if (!response.ok)
            return { status: 'skipped', detail: 'sms provider rejected the send' };
        return { status: 'done', detail: `sms sent ${shape.segments}` };
    },
};
