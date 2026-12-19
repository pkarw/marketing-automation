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
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { CounterInput } from "@open-mercato/ui/primitives/counter-input";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../../components/useMarketingMutation.js";
import { ProductCombobox } from "../../../../components/email/ProductCombobox.js";
function questionsOf(quiz) {
    return quiz.displayConfig.questions?.length ? quiz.displayConfig.questions : (quiz.questions ?? []);
}
export default function QuizEditorPage({ params }) {
    const t = useT();
    const runMutation = useMarketingMutation('quizzes', params.id);
    const [quiz, setQuiz] = React.useState(null);
    const [fields, setFields] = React.useState([]);
    const [forms, setForms] = React.useState([]);
    const [step, setStep] = React.useState(1);
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/quizzes/${params.id}`).then((result) => {
            if (result.ok && result.result) {
                const next = result.result;
                const questions = next.displayConfig?.questions?.length ? next.displayConfig.questions : (next.questions ?? []);
                setQuiz({ ...next, displayConfig: { ...next.displayConfig, questions } });
            }
        });
        void apiCall('/api/marketing_automation/forms').then((result) => {
            if (result.ok && result.result)
                setForms(result.result.items);
        });
    }, [params.id]);
    React.useEffect(() => {
        if (!quiz)
            return;
        void apiCall(`/api/marketing_automation/crm-fields?entityId=${encodeURIComponent(quiz.crmEntity)}`).then((result) => {
            if (result.ok && result.result)
                setFields(result.result.fields);
        });
    }, [quiz?.crmEntity]);
    if (!quiz)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    const questions = questionsOf(quiz);
    const setQuestions = (next) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, questions: next }, questions: next });
    const save = async (status) => {
        await runMutation(() => apiCall(`/api/marketing_automation/quizzes/${quiz.id}`, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                ...quiz,
                status: status ?? quiz.status,
                fieldMappings: quiz.fieldMappings,
                recommendationRules: quiz.recommendationRules,
                displayConfig: { ...quiz.displayConfig, questions },
                formId: quiz.formId ?? null,
            }),
        }));
        if (quiz.formId && quiz.displayConfig.doubleOptInEnabled !== undefined) {
            await runMutation(() => apiCall(`/api/marketing_automation/forms/${quiz.formId}`, {
                method: 'PATCH',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ doubleOptInEnabled: quiz.displayConfig.doubleOptInEnabled }),
            }));
        }
    };
    const steps = [1, 2, 3, 4].map((n) => ({
        id: String(n),
        label: t(`marketing_automation.v08.quiz.step.${n}`, `Step ${n}`),
        status: (n < step ? 'complete' : n === step ? 'current' : 'pending'),
    }));
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: ACQUISITION_TABS }), _jsx("div", { className: "mb-4", children: _jsx(StepIndicator, { steps: steps, clickableStatuses: ['complete', 'current', 'pending'], onStepClick: (id) => setStep(Number(id)) }) }), step === 1 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.title', 'Quiz title') }), _jsx(Input, { value: quiz.title, onChange: (event) => setQuiz({ ...quiz, title: event.target.value }) }), _jsx(Label, { children: t('marketing_automation.v08.quiz.formPicker', 'Linked capture form') }), _jsxs(Select, { value: quiz.formId ?? '', onValueChange: (value) => {
                                const form = forms.find((item) => item.id === value);
                                setQuiz({
                                    ...quiz,
                                    formId: value,
                                    displayConfig: { ...quiz.displayConfig, doubleOptInEnabled: form?.doubleOptInEnabled ?? true },
                                });
                            }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, { placeholder: t('marketing_automation.v08.quiz.formPicker', 'Linked capture form') }) }), _jsx(SelectContent, { children: forms.map((form) => _jsx(SelectItem, { value: form.id, children: form.title }, form.id)) })] }), _jsx(SwitchField, { label: t('marketing_automation.v08.quiz.doi', 'Require double opt-in before writing CRM fields'), checked: quiz.displayConfig.doubleOptInEnabled !== false, onCheckedChange: (checked) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, doubleOptInEnabled: checked === true } }) }), _jsx(SwitchField, { label: t('marketing_automation.v08.quiz.captureOptional', 'Allow skipping email and still show results'), checked: quiz.captureMode === 'optional', onCheckedChange: (checked) => setQuiz({ ...quiz, captureMode: checked ? 'optional' : 'required' }) }), _jsx(HintText, { children: t('marketing_automation.v08.quiz.anonymousHint', 'Anonymous results never create an empty CRM contact.') }), questions.map((question, index) => (_jsxs("div", { className: "space-y-2 rounded-md border p-3", children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.questionPrompt', 'Question') }), _jsx(Input, { value: question.prompt, onChange: (event) => {
                                        const next = questions.map((item, itemIndex) => itemIndex === index ? { ...item, prompt: event.target.value } : item);
                                        setQuestions(next);
                                    } }), _jsxs(Select, { value: question.kind, onValueChange: (value) => {
                                        const next = questions.map((item, itemIndex) => itemIndex === index ? { ...item, kind: value } : item);
                                        setQuestions(next);
                                    }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "single", children: t('marketing_automation.v08.quiz.kind.single', 'Single choice') }), _jsx(SelectItem, { value: "multi", children: t('marketing_automation.v08.quiz.kind.multi', 'Multiple choice') }), _jsx(SelectItem, { value: "text", children: t('marketing_automation.v08.quiz.kind.text', 'Short text') })] })] }), question.kind !== 'text' ? question.options.map((option, optionIndex) => (_jsxs("div", { className: "flex gap-2", children: [_jsx(Input, { value: option.label, onChange: (event) => {
                                                const next = questions.map((item, itemIndex) => {
                                                    if (itemIndex !== index)
                                                        return item;
                                                    const options = item.options.map((entry, entryIndex) => entryIndex === optionIndex
                                                        ? { ...entry, label: event.target.value, value: event.target.value.toLowerCase().replace(/\s+/g, '_') }
                                                        : entry);
                                                    return { ...item, options };
                                                });
                                                setQuestions(next);
                                            } }), _jsx(Button, { variant: "outline", onClick: () => {
                                                const next = questions.map((item, itemIndex) => itemIndex === index
                                                    ? { ...item, options: item.options.filter((_, entryIndex) => entryIndex !== optionIndex) }
                                                    : item);
                                                setQuestions(next);
                                            }, children: t('marketing_automation.v08.quiz.deleteOption', 'Remove option') })] }, `${question.key}-${optionIndex}`))) : null, question.kind !== 'text' ? (_jsx(Button, { variant: "outline", onClick: () => {
                                        const next = questions.map((item, itemIndex) => itemIndex === index
                                            ? { ...item, options: [...item.options, { value: `option_${item.options.length + 1}`, label: '' }] }
                                            : item);
                                        setQuestions(next);
                                    }, children: t('marketing_automation.v08.quiz.addOption', 'Add option') })) : null, _jsx(Button, { variant: "outline", onClick: () => setQuestions(questions.filter((_, itemIndex) => itemIndex !== index)), children: t('marketing_automation.v08.quiz.deleteQuestion', 'Delete question') })] }, question.key))), _jsx(Button, { variant: "outline", onClick: () => setQuestions([...questions, {
                                    key: `q${questions.length + 1}`,
                                    prompt: '',
                                    kind: 'single',
                                    options: [{ value: 'option_1', label: '' }],
                                }]), children: t('marketing_automation.v08.quiz.addQuestion', 'Add question') })] })) : null, step === 2 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.crmEntity', 'CRM record') }), _jsxs(Select, { value: quiz.crmEntity, onValueChange: (value) => setQuiz({ ...quiz, crmEntity: value }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "customers:person", children: t('marketing_automation.v08.quiz.crmPerson', 'Person') }), _jsx(SelectItem, { value: "customers:company", children: t('marketing_automation.v08.quiz.crmCompany', 'Company') })] })] }), fields.length === 0 ? (_jsx(HintText, { children: t('marketing_automation.v08.quiz.noCrmFields', 'No CRM custom fields yet. Answers stay on the quiz session until fields exist.') })) : questions.map((question) => {
                            const mapping = quiz.fieldMappings.find((item) => item.questionKey === question.key);
                            return (_jsxs("div", { className: "space-y-2 rounded-md border p-3", children: [_jsx("div", { className: "font-medium", children: question.prompt || t('marketing_automation.v08.quiz.questionPrompt', 'Question') }), _jsxs(Select, { value: mapping?.customFieldKey ?? '', onValueChange: (value) => {
                                            const field = fields.find((item) => item.key === value);
                                            const next = quiz.fieldMappings.filter((item) => item.questionKey !== question.key);
                                            next.push({
                                                questionKey: question.key,
                                                questionKind: question.kind,
                                                customFieldKey: value,
                                                customFieldKind: field?.kind ?? 'text',
                                            });
                                            setQuiz({ ...quiz, fieldMappings: next });
                                        }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, { placeholder: t('marketing_automation.v08.quiz.pickField', 'Choose a field') }) }), _jsx(SelectContent, { children: fields.map((field) => _jsx(SelectItem, { value: field.key, children: field.label }, field.key)) })] })] }, question.key));
                        }), _jsxs(Select, { value: quiz.overwritePolicy, onValueChange: (value) => setQuiz({ ...quiz, overwritePolicy: value }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "fill_empty", children: t('marketing_automation.v08.quiz.overwritePolicy.fillEmpty', 'Fill empty fields only') }), _jsx(SelectItem, { value: "always", children: t('marketing_automation.v08.quiz.overwritePolicy.always', 'Always update') })] })] })] })) : null, step === 3 ? (_jsxs("div", { className: "space-y-3", children: [(quiz.recommendationRules.length ? quiz.recommendationRules : [{
                                id: '1', priority: 1, questionKey: questions[0]?.key ?? 'preference', operator: 'eq', value: questions[0]?.options[0]?.value ?? '', skus: [], products: [],
                            }]).map((rule, ruleIndex) => {
                            const question = questions.find((item) => item.key === rule.questionKey) ?? questions[0];
                            return (_jsxs("div", { className: "space-y-2 rounded-md border p-3", children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.ruleIf', 'If the answer is') }), _jsxs(Select, { value: rule.questionKey, onValueChange: (value) => {
                                            const next = [...(quiz.recommendationRules.length ? quiz.recommendationRules : [rule])];
                                            next[ruleIndex] = { ...rule, questionKey: value };
                                            setQuiz({ ...quiz, recommendationRules: next });
                                        }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: questions.map((item) => _jsx(SelectItem, { value: item.key, children: item.prompt || item.key }, item.key)) })] }), _jsxs(Select, { value: rule.value, onValueChange: (value) => {
                                            const next = [...(quiz.recommendationRules.length ? quiz.recommendationRules : [rule])];
                                            next[ruleIndex] = { ...rule, value };
                                            setQuiz({ ...quiz, recommendationRules: next });
                                        }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: (question?.options ?? []).map((option) => _jsx(SelectItem, { value: option.value, children: option.label || option.value }, option.value)) })] }), _jsx(ProductCombobox, { onPick: (product) => {
                                            const current = quiz.recommendationRules.length ? quiz.recommendationRules : [rule];
                                            const next = current.map((item, index) => {
                                                if (index !== ruleIndex)
                                                    return item;
                                                const products = [...(item.products ?? []), { id: product.id, title: product.title, sku: product.sku }];
                                                return { ...item, products, skus: products.map((entry) => entry.id) };
                                            });
                                            setQuiz({ ...quiz, recommendationRules: next });
                                            void apiCall(`/api/marketing_automation/quizzes/${quiz.id}/availability?productId=${encodeURIComponent(product.id)}`).then((result) => {
                                                if (!result.ok || !result.result)
                                                    return;
                                                setQuiz((currentQuiz) => {
                                                    if (!currentQuiz)
                                                        return currentQuiz;
                                                    return {
                                                        ...currentQuiz,
                                                        recommendationRules: currentQuiz.recommendationRules.map((item) => ({
                                                            ...item,
                                                            products: (item.products ?? []).map((entry) => entry.id === product.id
                                                                ? { ...entry, available: result.result.available, quantity: result.result.quantity }
                                                                : entry),
                                                        })),
                                                    };
                                                });
                                            });
                                        } }), _jsx("div", { className: "flex flex-wrap gap-2", children: (rule.products ?? rule.skus.map((sku) => ({ id: sku, title: sku, sku, available: true, quantity: null }))).map((product) => (_jsxs(StatusBadge, { variant: product.available === false ? 'error' : 'success', children: [product.title, product.quantity != null
                                                    ? ` · ${t('marketing_automation.v08.quiz.stockAvailable', 'Available')}: ${product.quantity}`
                                                    : product.available === false
                                                        ? ` · ${t('marketing_automation.v08.quiz.stockOut', 'Out of stock')}`
                                                        : ''] }, product.id))) })] }, rule.id));
                        }), _jsx(Button, { variant: "outline", onClick: () => setQuiz({
                                ...quiz,
                                recommendationRules: [...quiz.recommendationRules, {
                                        id: String(quiz.recommendationRules.length + 1),
                                        priority: quiz.recommendationRules.length + 1,
                                        questionKey: questions[0]?.key ?? 'preference',
                                        operator: 'eq',
                                        value: questions[0]?.options[0]?.value ?? '',
                                        skus: [],
                                        products: [],
                                    }],
                            }), children: t('marketing_automation.v08.quiz.addRule', 'Add recommendation rule') }), _jsx(HintText, { children: t('marketing_automation.v08.quiz.wmsLiveFilter', 'Out-of-stock products are hidden with a live warehouse check.') })] })) : null, step === 4 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.presentation', 'Presentation') }), _jsxs(Select, { value: quiz.presentation, onValueChange: (value) => setQuiz({ ...quiz, presentation: value }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "popup", children: t('marketing_automation.v08.quiz.mode.popup', 'Popup') }), _jsx(SelectItem, { value: "slide_in", children: t('marketing_automation.v08.quiz.mode.slideIn', 'Slide-in') }), _jsx(SelectItem, { value: "inline", children: t('marketing_automation.v08.quiz.mode.inline', 'Inline') }), _jsx(SelectItem, { value: "lp", children: t('marketing_automation.v08.quiz.mode.lp', 'Hosted page') })] })] }), _jsx(Label, { children: t('marketing_automation.v08.quiz.delay', 'Delay before showing (seconds)') }), _jsx(CounterInput, { min: 0, max: 120, value: quiz.displayConfig.delaySeconds ?? 8, onChange: (value) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, delaySeconds: value ?? 0 } }) }), _jsx(Label, { children: t('marketing_automation.v08.quiz.scroll', 'Show after scroll percent') }), _jsx(CounterInput, { min: 0, max: 100, value: quiz.displayConfig.scrollPercent ?? 45, onChange: (value) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, scrollPercent: value ?? 0 } }) }), _jsx(SwitchField, { label: t('marketing_automation.v08.quiz.exitIntent', 'Show on exit intent'), checked: quiz.displayConfig.exitIntent !== false, onCheckedChange: (checked) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, exitIntent: checked === true } }) }), _jsx(Label, { children: t('marketing_automation.v08.quiz.capDays', 'Do not show again for (days)') }), _jsx(CounterInput, { min: 0, max: 365, value: quiz.displayConfig.capDays ?? 14, onChange: (value) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, capDays: value ?? 0 } }) }), _jsx(SwitchField, { label: t('marketing_automation.v08.quiz.hideCheckout', 'Hide on checkout and cart'), checked: quiz.displayConfig.hideCheckout !== false, onCheckedChange: (checked) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, hideCheckout: checked, hideCart: checked } }) }), _jsx(HintText, { children: t('marketing_automation.v08.quiz.embedHint', 'Copy the embed snippet to show a popup or slide-in on the storefront.') }), _jsx(Input, { readOnly: true, value: quiz.embedSnippet }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", onClick: () => { void navigator.clipboard.writeText(quiz.embedSnippet); }, children: t('marketing_automation.v08.quiz.copyEmbed', 'Copy embed code') }), _jsx(Button, { variant: "outline", asChild: true, children: _jsx("a", { href: quiz.previewUrl ?? `/api/marketing_automation/public/quizzes/${encodeURIComponent(quiz.slug)}/view`, target: "_blank", rel: "noreferrer", children: t('marketing_automation.v08.quiz.openPreview', 'Open live preview') }) })] }), _jsx("iframe", { title: quiz.title, src: quiz.previewUrl ?? `/api/marketing_automation/public/quizzes/${encodeURIComponent(quiz.slug)}/view`, className: "h-[420px] w-full rounded-md border" })] })) : null, _jsxs("div", { className: "mt-4 flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", disabled: step === 1, onClick: () => setStep(Math.max(1, step - 1)), children: t('marketing_automation.v08.quiz.back', 'Back') }), step < 4 ? (_jsx(Button, { onClick: () => setStep(Math.min(4, step + 1)), children: t('marketing_automation.v08.quiz.next', 'Next') })) : null, _jsx(Button, { variant: "outline", onClick: () => { void save('draft'); }, children: t('marketing_automation.v08.quiz.saveDraft', 'Save draft') }), _jsx(Button, { onClick: () => { void save('published'); }, children: t('marketing_automation.v08.quiz.publish', 'Publish quiz') })] })] }) }));
}
