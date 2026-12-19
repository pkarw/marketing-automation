"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
export default function QuizzesPage() {
    const t = useT();
    const runMutation = useMarketingMutation('quizzes');
    const [rows, setRows] = React.useState([]);
    const [formsAvailable, setFormsAvailable] = React.useState(true);
    const [loading, setLoading] = React.useState(true);
    const [title, setTitle] = React.useState('');
    const [slug, setSlug] = React.useState('');
    const [presentation, setPresentation] = React.useState('popup');
    const load = React.useCallback(async () => {
        setLoading(true);
        const result = await apiCall('/api/marketing_automation/quizzes');
        if (result.ok && result.result) {
            setRows(result.result.items);
            setFormsAvailable(result.result.formsAvailable);
        }
        setLoading(false);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const create = async () => {
        if (!title.trim() || !slug.trim())
            return;
        await runMutation(() => apiCall('/api/marketing_automation/quizzes', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ title, slug, presentation }),
        }));
        setTitle('');
        setSlug('');
        await load();
    };
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(BrandSwitcher, { onChange: () => { void load(); } }), _jsx(MarketingSubNav, { items: ACQUISITION_TABS }), !formsAvailable ? (_jsx(EmptyState, { title: t('marketing_automation.v08.quiz.formsMissing', 'The forms module is required for interactive quizzes.') })) : null, _jsxs("div", { className: "mb-4 flex flex-wrap items-end gap-2", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.title', 'Quiz title') }), _jsx(Input, { value: title, onChange: (event) => setTitle(event.target.value) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.slug', 'Public slug') }), _jsx(Input, { value: slug, onChange: (event) => setSlug(event.target.value) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.presentation', 'Presentation') }), _jsxs(Select, { value: presentation, onValueChange: setPresentation, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "popup", children: t('marketing_automation.v08.quiz.mode.popup', 'Popup') }), _jsx(SelectItem, { value: "slide_in", children: t('marketing_automation.v08.quiz.mode.slideIn', 'Slide-in') }), _jsx(SelectItem, { value: "inline", children: t('marketing_automation.v08.quiz.mode.inline', 'Inline') }), _jsx(SelectItem, { value: "lp", children: t('marketing_automation.v08.quiz.mode.lp', 'Hosted page') })] })] })] }), _jsx(Button, { onClick: () => { void create(); }, children: t('marketing_automation.v08.quiz.create', 'New quiz') })] }), loading ? _jsx(Spinner, {}) : rows.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.v08.quiz.empty', 'No quizzes yet. Start from a product finder or a blank quiz.') })) : (_jsx("ul", { className: "space-y-2", children: rows.map((row) => (_jsxs("li", { className: "flex items-center justify-between rounded-md border px-3 py-2", children: [_jsx(Link, { href: `/backend/marketing/quizzes/${row.id}`, children: row.title }), _jsx(StatusBadge, { variant: "neutral", children: row.status })] }, row.id))) }))] }) }));
}
