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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@open-mercato/ui/primitives/table";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
const TEMPLATES = [
    { key: 'product_finder', titleKey: 'marketing_automation.v08.quiz.template.productFinder', fallback: 'Find the right product' },
    { key: 'b2b_preferences', titleKey: 'marketing_automation.v08.quiz.template.b2b', fallback: 'B2B preference survey' },
    { key: 'needs_diagnosis', titleKey: 'marketing_automation.v08.quiz.template.needs', fallback: 'Needs diagnosis' },
    { key: 'blank', titleKey: 'marketing_automation.v08.quiz.template.blank', fallback: 'Blank quiz' },
];
export default function QuizzesPage() {
    const t = useT();
    const runMutation = useMarketingMutation('quizzes');
    const [rows, setRows] = React.useState([]);
    const [formsAvailable, setFormsAvailable] = React.useState(true);
    const [loading, setLoading] = React.useState(true);
    const [title, setTitle] = React.useState('');
    const [slug, setSlug] = React.useState('');
    const [presentation, setPresentation] = React.useState('popup');
    const [templateKey, setTemplateKey] = React.useState('product_finder');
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
            body: JSON.stringify({ title, slug, presentation, templateKey }),
        }));
        setTitle('');
        setSlug('');
        await load();
    };
    const published = rows.filter((row) => row.status === 'published').length;
    const responses = rows.reduce((sum, row) => sum + (row.responses ?? 0), 0);
    const conversions = rows.reduce((sum, row) => sum + (row.conversions ?? 0), 0);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(BrandSwitcher, { onChange: () => { void load(); } }), _jsx(MarketingSubNav, { items: ACQUISITION_TABS }), !formsAvailable ? (_jsx(EmptyState, { title: t('marketing_automation.v08.quiz.formsMissing', 'The forms module is required for interactive quizzes.') })) : null, _jsxs("div", { className: "mb-4 grid gap-2 md:grid-cols-4", children: [_jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v08.quiz.kpi.total', 'Quizzes') }), _jsx("div", { className: "text-lg font-medium", children: rows.length })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v08.quiz.kpi.published', 'Published') }), _jsx("div", { className: "text-lg font-medium", children: published })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v08.quiz.kpi.responses', 'Responses') }), _jsx("div", { className: "text-lg font-medium", children: responses })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v08.quiz.kpi.conversion', 'Identified completions') }), _jsx("div", { className: "text-lg font-medium", children: conversions })] })] }), _jsxs("div", { className: "mb-4 flex flex-wrap items-end gap-2", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.template', 'Starter template') }), _jsxs(Select, { value: templateKey, onValueChange: (value) => {
                                        setTemplateKey(value);
                                        const template = TEMPLATES.find((item) => item.key === value);
                                        if (template && !title)
                                            setTitle(t(template.titleKey, template.fallback));
                                    }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: TEMPLATES.map((template) => (_jsx(SelectItem, { value: template.key, children: t(template.titleKey, template.fallback) }, template.key))) })] })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.title', 'Quiz title') }), _jsx(Input, { value: title, onChange: (event) => setTitle(event.target.value) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.slug', 'Public slug') }), _jsx(Input, { value: slug, onChange: (event) => setSlug(event.target.value) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.quiz.presentation', 'Presentation') }), _jsxs(Select, { value: presentation, onValueChange: setPresentation, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "popup", children: t('marketing_automation.v08.quiz.mode.popup', 'Popup') }), _jsx(SelectItem, { value: "slide_in", children: t('marketing_automation.v08.quiz.mode.slideIn', 'Slide-in') }), _jsx(SelectItem, { value: "inline", children: t('marketing_automation.v08.quiz.mode.inline', 'Inline') }), _jsx(SelectItem, { value: "lp", children: t('marketing_automation.v08.quiz.mode.lp', 'Hosted page') })] })] })] }), _jsx(Button, { onClick: () => { void create(); }, children: t('marketing_automation.v08.quiz.create', 'New quiz') })] }), loading ? _jsx(Spinner, {}) : rows.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.v08.quiz.empty', 'No quizzes yet. Start from a product finder or a blank quiz.') })) : (_jsxs(Table, { children: [_jsx(TableHeader, { children: _jsxs(TableRow, { children: [_jsx(TableHead, { children: t('marketing_automation.v08.quiz.title', 'Quiz title') }), _jsx(TableHead, { children: t('marketing_automation.v08.quiz.status', 'Status') }), _jsx(TableHead, { children: t('marketing_automation.v08.quiz.responses', 'Responses') }), _jsx(TableHead, { children: t('marketing_automation.v08.quiz.conversion', 'Conversion') }), _jsx(TableHead, { children: t('marketing_automation.v08.quiz.actions', 'Actions') })] }) }), _jsx(TableBody, { children: rows.map((row) => (_jsxs(TableRow, { children: [_jsx(TableCell, { children: _jsx(Link, { href: `/backend/marketing/quizzes/${row.id}`, children: row.title }) }), _jsx(TableCell, { children: _jsx(StatusBadge, { variant: "neutral", children: t(`marketing_automation.v08.quiz.status.${row.status}`, row.status) }) }), _jsx(TableCell, { children: row.responses ?? 0 }), _jsxs(TableCell, { children: [Math.round((row.conversionRate ?? 0) * 100), "%"] }), _jsx(TableCell, { children: _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", asChild: true, children: _jsx("a", { href: `/api/marketing_automation/public/quizzes/${encodeURIComponent(row.slug)}/view`, target: "_blank", rel: "noreferrer", children: t('marketing_automation.v08.quiz.previewAction', 'Preview') }) }), _jsx(Button, { variant: "outline", onClick: () => {
                                                        void navigator.clipboard.writeText(`<script src="/api/marketing_automation/public/quizzes/${encodeURIComponent(row.slug)}/embed.js" async></script>`);
                                                    }, children: t('marketing_automation.v08.quiz.embed', 'Embed') })] }) })] }, row.id))) })] }))] }) }));
}
