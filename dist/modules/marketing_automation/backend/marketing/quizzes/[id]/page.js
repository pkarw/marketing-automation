"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { HintText } from "@open-mercato/ui/primitives/hint-text";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../../components/useMarketingMutation.js";
export default function QuizEditorPage({ params }) {
    const t = useT();
    const runMutation = useMarketingMutation('quizzes', params.id);
    const [quiz, setQuiz] = React.useState(null);
    const [fields, setFields] = React.useState([]);
    const [step, setStep] = React.useState(1);
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/quizzes/${params.id}`).then((result) => {
            if (result.ok && result.result)
                setQuiz(result.result);
        });
        void apiCall('/api/marketing_automation/crm-fields').then((result) => {
            if (result.ok && result.result)
                setFields(result.result.fields);
        });
    }, [params.id]);
    if (!quiz)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    const save = async (status) => {
        await runMutation(() => apiCall(`/api/marketing_automation/quizzes/${quiz.id}`, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...quiz, status: status ?? quiz.status }),
        }));
    };
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: ACQUISITION_TABS }), _jsx("div", { className: "mb-4 flex flex-wrap gap-2", children: [1, 2, 3, 4].map((n) => (_jsx(Button, { variant: step === n ? 'default' : 'outline', onClick: () => setStep(n), children: t(`marketing_automation.v08.quiz.step.${n}`, `Step ${n}`) }, n))) }), step === 1 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.title', 'Quiz title') }), _jsx(Input, { value: quiz.title, onChange: (event) => setQuiz({ ...quiz, title: event.target.value }) }), _jsx(SwitchField, { label: t('marketing_automation.v08.quiz.captureOptional', 'Allow skipping email and still show results'), checked: quiz.captureMode === 'optional', onCheckedChange: (checked) => setQuiz({ ...quiz, captureMode: checked ? 'optional' : 'required' }) }), _jsx(HintText, { children: t('marketing_automation.v08.quiz.anonymousHint', 'Anonymous results never create an empty CRM contact.') })] })) : null, step === 2 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.crmField', 'CRM custom field') }), fields.length === 0 ? (_jsx(HintText, { children: t('marketing_automation.v08.quiz.noCrmFields', 'No CRM custom fields yet. Answers stay on the quiz session until fields exist.') })) : (_jsxs(Select, { value: String(quiz.fieldMappings[0]?.customFieldKey ?? ''), onValueChange: (value) => {
                                const field = fields.find((item) => item.key === value);
                                setQuiz({
                                    ...quiz,
                                    fieldMappings: [{ questionKey: 'q1', questionKind: 'single', customFieldKey: value, customFieldKind: field?.kind ?? 'text' }],
                                });
                            }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, { placeholder: t('marketing_automation.v08.quiz.pickField', 'Choose a field') }) }), _jsx(SelectContent, { children: fields.map((field) => _jsxs(SelectItem, { value: field.key, children: [field.label, " (", field.kind, ")"] }, field.key)) })] })), _jsxs(Select, { value: quiz.overwritePolicy, onValueChange: (value) => setQuiz({ ...quiz, overwritePolicy: value }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "fill_empty", children: t('marketing_automation.v08.quiz.overwritePolicy.fillEmpty', 'Fill empty fields only') }), _jsx(SelectItem, { value: "always", children: t('marketing_automation.v08.quiz.overwritePolicy.always', 'Always update') })] })] })] })) : null, step === 3 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.sku', 'Recommended SKU') }), _jsx(Input, { value: String(quiz.recommendationRules[0]?.skus?.[0] ?? ''), onChange: (event) => setQuiz({
                                ...quiz,
                                recommendationRules: [{ id: '1', priority: 1, questionKey: 'q1', operator: 'eq', value: 'yes', skus: [event.target.value] }],
                            }) }), _jsx(HintText, { children: t('marketing_automation.v08.quiz.wmsLiveFilter', 'Out-of-stock products are hidden with a live warehouse check.') })] })) : null, step === 4 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(HintText, { children: t('marketing_automation.v08.quiz.embedHint', 'Copy the embed snippet to show a popup or slide-in on the storefront.') }), _jsx(Input, { readOnly: true, value: quiz.embedSnippet }), _jsx(SwitchField, { label: t('marketing_automation.v08.quiz.hideCheckout', 'Hide on checkout and cart'), checked: quiz.displayConfig.hideCheckout !== false, onCheckedChange: (checked) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, hideCheckout: checked, hideCart: checked } }) })] })) : null, _jsxs("div", { className: "mt-4 flex gap-2", children: [_jsx(Button, { variant: "outline", onClick: () => { void save('draft'); }, children: t('marketing_automation.v08.quiz.saveDraft', 'Save draft') }), _jsx(Button, { onClick: () => { void save('published'); }, children: t('marketing_automation.v08.quiz.publish', 'Publish quiz') })] })] }) }));
}
