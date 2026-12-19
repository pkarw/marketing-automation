"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
export default function PublicQuizPage({ params }) {
    const t = useT();
    const [quiz, setQuiz] = React.useState(null);
    const [answers, setAnswers] = React.useState({});
    const [email, setEmail] = React.useState('');
    const [consent, setConsent] = React.useState(false);
    const [products, setProducts] = React.useState(null);
    const [submitting, setSubmitting] = React.useState(false);
    const [error, setError] = React.useState(null);
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/public/quizzes/${encodeURIComponent(params.slug)}?org=${encodeURIComponent(params.orgSlug)}`)
            .then((result) => {
            if (result.ok && result.result)
                setQuiz(result.result);
            else
                setError(t('marketing_automation.v08.quiz.public.unavailable', 'This quiz is not available right now.'));
        });
    }, [params.orgSlug, params.slug, t]);
    const submit = async (skipCapture) => {
        if (submitting)
            return;
        setSubmitting(true);
        setError(null);
        const result = await apiCall(`/api/marketing_automation/public/quizzes/${encodeURIComponent(params.slug)}/complete`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                answers,
                email: skipCapture ? undefined : email || undefined,
                consent: skipCapture ? false : consent,
                orgSlug: params.orgSlug,
            }),
        });
        if (!result.ok) {
            setError(t('marketing_automation.v08.quiz.public.unavailable', 'This quiz is not available right now.'));
            setSubmitting(false);
            return;
        }
        setProducts(result.result?.recommendations?.products ?? []);
        setSubmitting(false);
    };
    if (products) {
        return (_jsxs("div", { className: "mx-auto max-w-md space-y-3 p-6", children: [_jsx("h1", { className: "text-xl font-semibold", children: t('marketing_automation.v08.quiz.public.recommendations', 'Recommended products') }), products.length === 0 ? (_jsx("p", { children: t('marketing_automation.v08.quiz.public.noMatch', 'No in-stock recommendation matched these answers.') })) : (_jsx("ul", { className: "space-y-2", children: products.map((product) => _jsx("li", { children: product.title }, product.sku)) }))] }));
    }
    if (!quiz) {
        return _jsx("p", { className: "p-6", children: error || t('marketing_automation.v08.quiz.public.loading', 'Loading the quiz…') });
    }
    return (_jsxs("form", { className: "mx-auto max-w-md space-y-4 p-6", onSubmit: (event) => {
            event.preventDefault();
            void submit(false);
        }, children: [_jsx("h1", { className: "text-xl font-semibold", children: quiz.title }), quiz.questions.map((question) => (_jsxs("fieldset", { className: "space-y-2", children: [_jsx("legend", { className: "font-medium", children: question.prompt }), question.kind === 'text' ? (_jsx(Input, { value: String(answers[question.key] ?? ''), onChange: (event) => setAnswers({ ...answers, [question.key]: event.target.value }) })) : question.options.map((option) => (_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx("input", { type: question.kind === 'multi' ? 'checkbox' : 'radio', name: question.key, checked: question.kind === 'multi'
                                    ? Array.isArray(answers[question.key]) && answers[question.key].includes(option.value)
                                    : answers[question.key] === option.value, onChange: () => {
                                    if (question.kind === 'multi') {
                                        const current = Array.isArray(answers[question.key]) ? answers[question.key] : [];
                                        const next = current.includes(option.value)
                                            ? current.filter((item) => item !== option.value)
                                            : [...current, option.value];
                                        setAnswers({ ...answers, [question.key]: next });
                                    }
                                    else {
                                        setAnswers({ ...answers, [question.key]: option.value });
                                    }
                                } }), option.label] }, option.value)))] }, question.key))), quiz.captureMode !== 'optional' || email || consent ? (_jsxs(_Fragment, { children: [_jsx(Input, { type: "email", value: email, onChange: (event) => setEmail(event.target.value), placeholder: t('marketing_automation.v08.quiz.public.email', 'Email') }), _jsx(CheckboxField, { id: "quiz-consent", label: t('marketing_automation.v08.quiz.public.consent', 'I agree to receive email.'), checked: consent, onCheckedChange: (checked) => setConsent(checked === true) })] })) : (_jsxs(_Fragment, { children: [_jsx(Input, { type: "email", value: email, onChange: (event) => setEmail(event.target.value), placeholder: t('marketing_automation.v08.quiz.public.email', 'Email') }), _jsx(CheckboxField, { id: "quiz-consent", label: t('marketing_automation.v08.quiz.public.consent', 'I agree to receive email.'), checked: consent, onCheckedChange: (checked) => setConsent(checked === true) })] })), error ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: error }) }) : null, _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { type: "submit", disabled: submitting, children: t('marketing_automation.v08.quiz.public.submit', 'See recommendations') }), quiz.captureMode === 'optional' ? (_jsx(Button, { type: "button", variant: "outline", disabled: submitting, onClick: () => { void submit(true); }, children: t('marketing_automation.v08.quiz.public.skip', 'Skip and see results') })) : null] })] }));
}
