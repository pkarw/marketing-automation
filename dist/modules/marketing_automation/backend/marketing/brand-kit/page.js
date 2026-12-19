'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { CONTENT_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { BODY_FONTS, DEFAULT_BRAND_KIT, HEADING_FONTS } from "../../../lib/email/schema.js";
import { contrastRatio, meetsWcagAa } from "../../../lib/email/contrast.js";
import { swatchesFromBrand } from "../../../lib/email/color.js";
import { ColorPickerField } from "../../../components/email/ColorPickerField.js";
import { useUnsavedGuard } from "../../../components/useUnsavedGuard.js";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { BrandSwitcher, brandApiSuffix } from "../../../components/BrandSwitcher.js";
import { ImageUrlField } from "../../../components/email/ImageUrlField.js";
import { MediaPickerDialog } from "../../../components/email/MediaPickerDialog.js";
const COLOR_KEYS = ['primary', 'secondary', 'background', 'surface', 'text', 'mutedText', 'link'];
export default function BrandKitPage() {
    const t = useT();
    const [kit, setKit] = React.useState(DEFAULT_BRAND_KIT);
    const [saved, setSaved] = React.useState(JSON.stringify(DEFAULT_BRAND_KIT));
    const [loading, setLoading] = React.useState(true);
    const [saving, setSaving] = React.useState(false);
    const [frame, setFrame] = React.useState(600);
    const [picker, setPicker] = React.useState(false);
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const runMutation = useMarketingMutation('brand-kit');
    const dirty = JSON.stringify(kit) !== saved;
    useUnsavedGuard(dirty, () => confirm({ text: t('marketing_automation.studio.unsaved', 'Leave without saving?') }));
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/brand-kit${brandApiSuffix()}`).then((result) => {
            if (result.ok && result.result?.kit) {
                setKit(result.result.kit);
                setSaved(JSON.stringify(result.result.kit));
            }
            setLoading(false);
        });
    }, []);
    const save = async () => {
        setSaving(true);
        try {
            await runMutation(() => apiCallOrThrow('/api/marketing_automation/brand-kit', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ kit }),
            }));
            setSaved(JSON.stringify(kit));
            flash(t('marketing_automation.studio.brand.saved', 'Brand kit saved.'), 'success');
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
        finally {
            setSaving(false);
        }
    };
    const textOnSurface = contrastRatio(kit.colors.text, kit.colors.surface);
    const primaryOnSurface = contrastRatio(kit.colors.primary, kit.colors.surface);
    return (_jsxs(Page, { children: [_jsxs(PageBody, { children: [_jsx(BrandSwitcher, {}), _jsx(MarketingSubNav, { items: CONTENT_TABS }), _jsx("p", { className: "mb-3 text-sm", children: _jsx("a", { className: "text-primary underline", href: "/backend/marketing/analytics-integrations", children: t('marketing_automation.v10.brandKit.utmLink', 'Global UTM auto-tagging lives in Analytics and UTM') }) }), loading ? _jsx(Spinner, {}) : (_jsxs("div", { className: "grid gap-4 lg:grid-cols-[55%_45%]", children: [_jsxs("div", { className: "space-y-3", children: [_jsxs(Card, { title: t('marketing_automation.studio.brand.logo', 'Logo and name'), children: [_jsx(Input, { value: kit.logoAlt, "aria-label": t('marketing_automation.studio.field.alt', 'Alt text'), onChange: (event) => setKit({ ...kit, logoAlt: event.target.value }) }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => setPicker(true), children: t('marketing_automation.mediaPicker.open', 'Choose from library') }), _jsx(MediaPickerDialog, { open: picker, onOpenChange: setPicker, onPick: (item) => setKit({ ...kit, logoUrl: item.url, logoAlt: item.alt || kit.logoAlt }) }), _jsx(ImageUrlField, { value: kit.logoUrl ?? '', onChange: (url) => setKit({ ...kit, logoUrl: url || null }), allowUpload: true })] }), _jsxs(Card, { title: t('marketing_automation.studio.brand.colors', 'Colors'), children: [COLOR_KEYS.map((key) => (_jsx(ColorPickerField, { label: t(`marketing_automation.studio.brand.color.${key}`, key), value: kit.colors[key] ?? '#2563eb', swatches: swatchesFromBrand(kit.colors), onChange: (next) => setKit({ ...kit, colors: { ...kit.colors, [key]: next } }) }, key))), _jsx(ContrastLine, { ok: meetsWcagAa(textOnSurface), ratio: textOnSurface, label: t('marketing_automation.studio.brand.contrastText', 'Text on surface') }), _jsx(ContrastLine, { ok: meetsWcagAa(primaryOnSurface, true), ratio: primaryOnSurface, label: t('marketing_automation.studio.brand.contrastButton', 'Primary on surface') })] }), _jsxs(Card, { title: t('marketing_automation.studio.brand.type', 'Typography and buttons'), children: [_jsxs("label", { className: "block text-sm text-foreground", children: [t('marketing_automation.studio.brand.headingFont', 'Heading font'), _jsx("select", { className: "mt-1 w-full rounded-md border border-border bg-card px-2 py-1", value: kit.typography.headingFont, onChange: (event) => setKit({ ...kit, typography: { ...kit.typography, headingFont: event.target.value } }), children: HEADING_FONTS.map((font) => _jsx("option", { value: font, style: { fontFamily: font }, children: t(`marketing_automation.studio.font.${font}`, font) }, font)) })] }), _jsxs("label", { className: "block text-sm text-foreground", children: [t('marketing_automation.studio.brand.bodyFont', 'Body font'), _jsx("select", { className: "mt-1 w-full rounded-md border border-border bg-card px-2 py-1", value: kit.typography.bodyFont, onChange: (event) => setKit({ ...kit, typography: { ...kit.typography, bodyFont: event.target.value } }), children: BODY_FONTS.map((font) => _jsx("option", { value: font, style: { fontFamily: font }, children: t(`marketing_automation.studio.font.${font}`, font) }, font)) })] })] }), _jsxs(Card, { title: t('marketing_automation.studio.brand.footer', 'Default footer and socials'), children: [_jsx(Input, { value: kit.footer.companyLine, "aria-label": t('marketing_automation.studio.field.company', 'Company'), onChange: (event) => setKit({ ...kit, footer: { ...kit.footer, companyLine: event.target.value } }) }), _jsx(Input, { value: kit.footer.addressLine, "aria-label": t('marketing_automation.studio.brand.address', 'Address'), onChange: (event) => setKit({ ...kit, footer: { ...kit.footer, addressLine: event.target.value } }) }), _jsxs("button", { type: "button", className: "inline-flex items-center gap-1 text-xs text-muted-foreground", onClick: () => setKit(DEFAULT_BRAND_KIT), children: [_jsx(RotateCcw, { className: "h-3.5 w-3.5" }), t('marketing_automation.studio.brand.reset', 'Reset to defaults')] })] }), _jsx(Button, { type: "button", disabled: saving || !dirty, onClick: () => void save(), children: saving ? _jsx(Spinner, {}) : t('marketing_automation.action.save', 'Save') })] }), _jsxs("div", { className: "lg:sticky lg:top-4 lg:self-start", children: [_jsxs("div", { className: "mb-2 flex gap-1", children: [_jsx(Button, { type: "button", size: "sm", variant: frame === 600 ? 'default' : 'outline', onClick: () => setFrame(600), children: t('marketing_automation.studio.desktop', 'Desktop') }), _jsx(Button, { type: "button", size: "sm", variant: frame === 375 ? 'default' : 'outline', onClick: () => setFrame(375), children: t('marketing_automation.studio.mobile', 'Mobile') })] }), _jsx("div", { className: "mx-auto rounded-md border border-border p-4", style: { width: frame, background: kit.colors.background, color: kit.colors.text }, children: _jsxs("div", { className: "rounded-md p-4", style: { background: kit.colors.surface }, children: [kit.logoUrl ? _jsx("img", { src: kit.logoUrl, alt: kit.logoAlt, style: { width: kit.logoWidthPx } }) : _jsx("div", { className: "text-sm", children: kit.logoAlt || t('marketing_automation.studio.brand.logo', 'Logo and name') }), _jsx("div", { className: "mt-3 text-lg", style: { fontFamily: kit.typography.headingFont }, children: t('marketing_automation.studio.brand.previewHeading', 'A heading') }), _jsx("p", { className: "mt-2 text-sm", style: { color: kit.colors.mutedText }, children: t('marketing_automation.studio.brand.previewBody', 'Body text inherits the brand kit.') }), _jsx("div", { className: "mt-3 inline-block px-3 py-2 text-sm", style: { background: kit.colors.primary, color: kit.colors.surface, borderRadius: kit.buttonStyle.borderRadiusPx }, children: t('marketing_automation.studio.brand.previewButton', 'Button') }), _jsxs("p", { className: "mt-4 text-xs", style: { color: kit.colors.mutedText }, children: [kit.footer.companyLine, " \u00B7 ", _jsx("a", { href: "https://example.com/unsubscribe", children: t('marketing_automation.studio.brand.sampleUnsubscribeLabel', 'Unsubscribe') })] })] }) })] })] }))] }), ConfirmDialogElement] }));
}
function Card({ title, children }) {
    return (_jsxs("details", { open: true, className: "rounded-md border border-border p-3", children: [_jsx("summary", { className: "cursor-pointer text-sm font-medium text-foreground", children: title }), _jsx("div", { className: "mt-3 space-y-2", children: children })] }));
}
function ContrastLine({ ok, ratio, label }) {
    const t = useT();
    return (_jsxs("p", { className: ok ? 'text-sm text-status-success-text' : 'text-sm text-status-warning-text', children: [label, ": ", ratio === null ? '—' : ratio.toFixed(2), " ", ok ? t('marketing_automation.studio.brand.aaPass', 'WCAG AA') : t('marketing_automation.studio.brand.aaFail', 'Below WCAG AA')] }));
}
