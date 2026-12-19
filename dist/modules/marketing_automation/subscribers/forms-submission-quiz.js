import { MarketingQuizConfig } from "../data/entities.js";
import { completeQuizSession } from "../lib/quizzes.js";
export const metadata = {
    event: 'forms.submission.submitted',
    persistent: true,
    id: 'marketing_automation:quiz-forms-submission',
};
export default async function handle(payload, ctx) {
    const submissionId = typeof payload.submissionId === 'string' ? payload.submissionId : '';
    if (!submissionId)
        return;
    const em = ctx.resolve('em');
    try {
        const rows = await em.execute(`select v.form_id, s.tenant_id, s.organization_id, '{}'::jsonb as answers
         from forms_form_submission s
         join forms_form_version v on v.id = s.form_version_id
        where s.id = ? limit 1`, [submissionId]);
        const row = rows[0];
        if (!row)
            return;
        const quiz = await em.findOne(MarketingQuizConfig, {
            tenantId: row.tenant_id,
            organizationId: row.organization_id,
            formId: row.form_id,
        });
        if (!quiz)
            return;
        const answers = typeof row.answers === 'string' ? JSON.parse(row.answers) : row.answers ?? {};
        await completeQuizSession(em, { tenantId: row.tenant_id, organizationId: row.organization_id }, {
            quizId: quiz.id,
            answers,
            email: typeof answers.email === 'string' ? answers.email : null,
            consent: answers.consent === true,
        });
    }
    catch {
        // forms module optional
    }
}
