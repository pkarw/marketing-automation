'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { AlignCenter, AlignLeft, AlignRight, RotateCcw } from "lucide-react";
import { Button } from "@open-mercato/ui/primitives/button";
import { CounterInput } from "@open-mercato/ui/primitives/counter-input";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Slider } from "@open-mercato/ui/primitives/slider";
import { ImageUpload } from "@open-mercato/ui/primitives/image-upload";
import { Input } from "@open-mercato/ui/primitives/input";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { COPY_PLACEHOLDERS } from "../../lib/interpolate.js";
import { uploadAttachment } from "./upload-attachment.js";
import { ColorPickerField } from "./ColorPickerField.js";
import { ProductCombobox } from "./ProductCombobox.js";
import { VisibilityPanel } from "./VisibilityPanel.js";
import { MediaPickerDialog } from "./MediaPickerDialog.js";
import { CART_SUMMARY_DEFAULTS } from "../../lib/engine/cart-summary.js";
import { swatchesFromBrand } from "../../lib/email/color.js";
import { HEADING_FONTS } from "../../lib/email/schema.js";
export function EmailBlockInspector({ block, brandKit, hasCatalog, hasAttachments, onChange, onRemove, }) {
    const t = useT();
    if (!block) {
        return (_jsx("aside", { className: "w-80 shrink-0 border-l border-border p-3 text-sm text-muted-foreground", children: t('marketing_automation.studio.inspector.empty', 'Select a block to edit it.') }));
    }
    return (_jsxs("aside", { className: "flex w-80 shrink-0 flex-col gap-3 overflow-auto border-l border-border p-3", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t(`marketing_automation.studio.block.${block.type}`, block.type) }), _jsx(VariablePicker, { onInsert: (token) => insertInto(block, token, onChange) }), block.type === 'heading' || block.type === 'text' ? (_jsx(Textarea, { value: block.text, onChange: (event) => onChange({ text: event.target.value }) })) : null, block.type === 'image' ? (_jsx(ImageFields, { block: block, hasAttachments: hasAttachments, onChange: onChange })) : null, block.type === 'button' ? (_jsxs(_Fragment, { children: [_jsx(Input, { value: block.label, "aria-label": t('marketing_automation.studio.field.label', 'Label'), onChange: (event) => onChange({ label: event.target.value }) }), _jsx(Input, { value: block.href, "aria-label": t('marketing_automation.studio.field.url', 'URL'), onChange: (event) => onChange({ href: event.target.value }) })] })) : null, block.type === 'product_card' ? (_jsx(ProductFields, { block: block, hasCatalog: hasCatalog, onChange: onChange })) : null, block.type === 'coupon_code' ? (_jsxs(_Fragment, { children: [_jsxs(SegmentedControl, { value: block.source, onValueChange: (source) => onChange({ source }), children: [_jsx(SegmentedControlItem, { value: "journey_step", children: t('marketing_automation.emailStudio.blocks.couponCode.journey', 'Code from journey step') }), _jsx(SegmentedControlItem, { value: "static_code", children: t('marketing_automation.emailStudio.blocks.couponCode.static', 'Fixed promotion code') })] }), block.source === 'static_code' ? (_jsx(Input, { value: block.staticCode ?? '', onChange: (event) => onChange({ staticCode: event.target.value.toUpperCase() }), "aria-label": t('marketing_automation.emailStudio.blocks.couponCode.static', 'Fixed promotion code') })) : null, _jsx(Input, { value: block.heading, onChange: (event) => onChange({ heading: event.target.value }) }), _jsxs(SegmentedControl, { value: block.frame, onValueChange: (frame) => onChange({ frame }), children: [_jsx(SegmentedControlItem, { value: "dashed", children: t('marketing_automation.emailStudio.blocks.couponCode.dashed', 'Dashed coupon') }), _jsx(SegmentedControlItem, { value: "card", children: t('marketing_automation.emailStudio.blocks.couponCode.card', 'Shadow card') }), _jsx(SegmentedControlItem, { value: "bar", children: t('marketing_automation.emailStudio.blocks.couponCode.bar', 'Minimal bar') })] })] })) : null, block.type === 'cart_summary' ? (_jsxs(_Fragment, { children: [_jsxs(SegmentedControl, { value: block.layout, onValueChange: (layout) => onChange({ layout }), children: [_jsx(SegmentedControlItem, { value: "list", children: t('marketing_automation.emailStudio.blocks.cartSummary.list', 'Vertical list') }), _jsx(SegmentedControlItem, { value: "grid", children: t('marketing_automation.emailStudio.blocks.cartSummary.grid', 'Compact grid') })] }), _jsx(CounterInput, { value: block.maxItems, min: 1, max: 8, onChange: (maxItems) => onChange({ maxItems }) }), _jsx(CheckboxField, { checked: block.stockGuardrail?.enabled !== false, onCheckedChange: (checked) => onChange({ stockGuardrail: { ...(block.stockGuardrail ?? CART_SUMMARY_DEFAULTS.stockGuardrail), enabled: checked === true } }), label: t('marketing_automation.emailStudio.blocks.cartSummary.wms', 'Protect against warehouse shortages') })] })) : null, block.type === 'footer' ? (_jsxs(_Fragment, { children: [_jsx(Input, { value: block.companyLine, "aria-label": t('marketing_automation.studio.field.company', 'Company'), onChange: (event) => onChange({ companyLine: event.target.value }) }), _jsx(Input, { value: block.unsubscribeLabel, "aria-label": t('marketing_automation.studio.field.unsubscribe', 'Unsubscribe label'), onChange: (event) => onChange({ unsubscribeLabel: event.target.value }) })] })) : null, _jsx(StyleControls, { style: block.styleOverrides, swatches: brandKit ? swatchesFromBrand(brandKit.colors) : [], onChange: (styleOverrides) => onChange({ styleOverrides }) }), _jsx(VisibilityPanel, { value: block.visibilityRule, onChange: (visibilityRule) => onChange({ visibilityRule }) }), block.type === 'social' ? (_jsxs("label", { className: "flex items-center gap-2 text-sm text-foreground", children: [_jsx("input", { type: "checkbox", checked: block.useBrandKitLinks, onChange: (event) => onChange({ useBrandKitLinks: event.target.checked }) }), t('marketing_automation.studio.field.useBrandSocials', 'Use brand kit social links')] })) : null, brandKit ? (_jsxs("div", { className: "flex items-center justify-between text-xs text-muted-foreground", children: [_jsx("span", { children: t('marketing_automation.studio.inspector.inherits', 'Inherits the brand kit') }), _jsx("button", { type: "button", title: t('marketing_automation.studio.inspector.reset', 'Reset to the brand kit'), onClick: () => onChange({ styleOverrides: undefined }), children: _jsx(RotateCcw, { className: "h-3.5 w-3.5" }) })] })) : null, _jsx(Button, { type: "button", variant: "outline", onClick: onRemove, children: t('marketing_automation.action.removeNode', 'Remove') })] }));
}
function VariablePicker({ onInsert }) {
    const t = useT();
    return (_jsxs("div", { className: "space-y-1", children: [_jsx("div", { className: "text-xs text-muted-foreground", "data-tour": "marketing_automation.studio.variable-picker", children: t('marketing_automation.studio.variable', 'Variable') }), _jsxs(Select, { onValueChange: (value) => {
                    if (value)
                        onInsert(value);
                }, children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.studio.variable', 'Variable'), children: _jsx(SelectValue, { placeholder: t('marketing_automation.studio.variablePlaceholder', 'Insert a variable') }) }), _jsxs(SelectContent, { children: [COPY_PLACEHOLDERS.map((token) => (_jsx(SelectItem, { value: token, children: t(`marketing_automation.studio.var.${token.slice(2, -2)}`, token.slice(2, -2)) }, token))), _jsx(SelectItem, { value: '{{customer.displayName | default: "there"}}', children: t('marketing_automation.studio.variableDefault', 'Name, or “there”') })] })] })] }));
}
function insertInto(block, token, onChange) {
    if (block.type === 'heading' || block.type === 'text')
        onChange({ text: `${block.text}${token}` });
    else if (block.type === 'button')
        onChange({ label: `${block.label}${token}` });
    else if (block.type === 'footer')
        onChange({ unsubscribeLabel: block.unsubscribeLabel.includes('{{') ? block.unsubscribeLabel : `${block.unsubscribeLabel} ${token}` });
}
function ImageFields({ block, hasAttachments, onChange, }) {
    const t = useT();
    const [hint, setHint] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const [picker, setPicker] = React.useState(false);
    const send = (file) => {
        setBusy(true);
        void uploadAttachment(file).then((url) => {
            setBusy(false);
            if (url)
                onChange({ src: url });
            else
                setHint(true);
        });
    };
    return (_jsxs(_Fragment, { children: [block.src ? _jsx("img", { src: block.src, alt: block.alt, className: "max-h-24 rounded-md border border-border" }) : null, _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => setPicker(true), children: t('marketing_automation.mediaPicker.open', 'Choose from library') }), _jsx(MediaPickerDialog, { open: picker, onOpenChange: setPicker, emailContext: true, onPick: (item) => onChange({ src: item.url, alt: item.alt, attachmentId: item.attachmentId }) }), hasAttachments ? (_jsx(ImageUpload, { src: block.src || null, alt: block.alt, kind: "company", minWidth: 1, minHeight: 1, heading: busy ? t('marketing_automation.studio.uploading', 'Uploading…') : t('marketing_automation.studio.dropImage', 'Drop an image, or choose a file'), onChange: (file) => {
                    if (file)
                        send(file);
                    else
                        onChange({ src: '' });
                } })) : null, _jsx(Input, { value: block.src, "aria-label": t('marketing_automation.studio.field.url', 'URL'), placeholder: t('marketing_automation.studio.field.url', 'URL'), onChange: (event) => onChange({ src: event.target.value }) }), _jsx(Input, { value: block.alt, "aria-label": t('marketing_automation.studio.field.alt', 'Alt text'), onChange: (event) => onChange({ alt: event.target.value }) }), hint || !hasAttachments ? (_jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.studio.uploadFallback', 'Paste an image URL. File upload is not available here.') })) : null] }));
}
function StyleControls({ style, swatches, onChange, }) {
    const t = useT();
    const current = style ?? {};
    const patch = (next) => onChange({ ...current, ...next });
    return (_jsxs("div", { className: "space-y-2 border-t border-border pt-2", children: [_jsxs(SegmentedControl, { value: current.align ?? 'left', onValueChange: (align) => patch({ align: align }), "aria-label": t('marketing_automation.studio.style.align', 'Alignment'), children: [_jsx(SegmentedControlItem, { value: "left", "aria-label": t('marketing_automation.studio.style.left', 'Left'), children: _jsx(AlignLeft, { className: "h-4 w-4" }) }), _jsx(SegmentedControlItem, { value: "center", "aria-label": t('marketing_automation.studio.style.center', 'Center'), children: _jsx(AlignCenter, { className: "h-4 w-4" }) }), _jsx(SegmentedControlItem, { value: "right", "aria-label": t('marketing_automation.studio.style.right', 'Right'), children: _jsx(AlignRight, { className: "h-4 w-4" }) })] }), _jsx(ColorPickerField, { label: t('marketing_automation.studio.style.text', 'Text color'), value: current.textColor ?? '#111827', swatches: swatches, onChange: (textColor) => patch({ textColor }) }), _jsx(ColorPickerField, { label: t('marketing_automation.studio.style.background', 'Background'), value: current.backgroundColor ?? '#ffffff', swatches: swatches, onChange: (backgroundColor) => patch({ backgroundColor }) }), _jsx(RangeField, { label: t('marketing_automation.studio.style.padding', 'Padding'), min: 0, max: 64, value: current.paddingPx ?? 8, onChange: (paddingPx) => patch({ paddingPx }) }), _jsx(RangeField, { label: t('marketing_automation.studio.style.radius', 'Corner radius'), min: 0, max: 32, value: current.borderRadiusPx ?? 4, onChange: (borderRadiusPx) => patch({ borderRadiusPx }) }), _jsx(RangeField, { label: t('marketing_automation.studio.style.size', 'Font size'), min: 12, max: 40, value: current.fontSizePx ?? 16, onChange: (fontSizePx) => patch({ fontSizePx }) }), _jsxs("div", { className: "space-y-1", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.studio.style.font', 'Font') }), _jsxs(Select, { value: current.fontFamily ?? '__inherit__', onValueChange: (value) => patch({ fontFamily: value === '__inherit__' ? undefined : value }), children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.studio.style.font', 'Font'), children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "__inherit__", children: t('marketing_automation.studio.style.fontInherit', 'Brand kit font') }), HEADING_FONTS.map((font) => (_jsx(SelectItem, { value: font, children: font }, font)))] })] })] })] }));
}
function RangeField({ label, min, max, value, onChange }) {
    return (_jsxs("label", { className: "block text-xs text-muted-foreground", children: [label, _jsxs("span", { className: "mt-1 flex items-center gap-2", children: [_jsx(Slider, { className: "flex-1", "aria-label": label, min: min, max: max, value: [value], onValueChange: (next) => onChange(next[0] ?? min) }), _jsx(CounterInput, { "aria-label": `${label} px`, min: min, max: max, value: value, onChange: (next) => onChange(next ?? min) })] })] }));
}
function ProductFields({ block, hasCatalog, onChange, }) {
    const t = useT();
    return (_jsxs(_Fragment, { children: [hasCatalog ? (_jsx(ProductCombobox, { onPick: (product) => onChange({
                    productId: product.id,
                    title: product.title,
                    priceText: product.priceText || block.priceText,
                    imageUrl: product.imageUrl,
                    ctaUrl: product.ctaUrl || block.ctaUrl,
                }) })) : (_jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.studio.productManual', 'No product catalog is connected. Fill the card in by hand.') })), !hasCatalog ? (_jsxs(_Fragment, { children: [_jsx(Input, { value: block.title, "aria-label": t('marketing_automation.studio.field.title', 'Title'), onChange: (event) => onChange({ title: event.target.value }) }), _jsx(Input, { value: block.priceText, "aria-label": t('marketing_automation.studio.field.price', 'Price'), onChange: (event) => onChange({ priceText: event.target.value }) }), _jsx(Input, { value: block.imageUrl ?? '', "aria-label": t('marketing_automation.studio.field.image', 'Image URL'), onChange: (event) => onChange({ imageUrl: event.target.value }) }), _jsx(Input, { value: block.ctaUrl, "aria-label": t('marketing_automation.studio.field.url', 'URL'), onChange: (event) => onChange({ ctaUrl: event.target.value }) })] })) : null, _jsx(Input, { value: block.ctaLabel, "aria-label": t('marketing_automation.studio.field.cta', 'Button label'), onChange: (event) => onChange({ ctaLabel: event.target.value }) }), block.productId ? (_jsxs("div", { className: "space-y-2 rounded-md border border-border p-2", children: [_jsx(CheckboxField, { checked: block.stockGuardrail?.enabled !== false, onCheckedChange: (checked) => onChange({ stockGuardrail: { enabled: checked === true, onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide', substituteRule: block.stockGuardrail?.substituteRule ?? 'relations', lowStockBadge: block.stockGuardrail?.lowStockBadge ?? { enabled: true, threshold: 5, label: t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'), tone: 'warning' } } }), label: t('marketing_automation.stockGuardrail.enabled', 'Live WMS stock guardrail') }), _jsxs(Select, { value: block.stockGuardrail?.onOutOfStock ?? 'hide', onValueChange: (value) => onChange({ stockGuardrail: { ...(block.stockGuardrail ?? { enabled: true }), enabled: true, onOutOfStock: value, lowStockBadge: block.stockGuardrail?.lowStockBadge ?? { enabled: true, threshold: 5, label: t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'), tone: 'warning' } } }), children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.stockGuardrail.outOfStockAction', 'When out of stock'), children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "hide", children: t('marketing_automation.stockGuardrail.hide', 'Hide this product card') }), _jsx(SelectItem, { value: "substitute", children: t('marketing_automation.stockGuardrail.substitute', 'Substitute an available product') }), _jsx(SelectItem, { value: "skip_email", children: t('marketing_automation.stockGuardrail.skip', 'Skip the whole email') })] })] }), _jsx(CheckboxField, { checked: block.stockGuardrail?.lowStockBadge?.enabled !== false, onCheckedChange: (checked) => onChange({
                            stockGuardrail: {
                                enabled: true,
                                onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide',
                                substituteRule: block.stockGuardrail?.substituteRule ?? 'relations',
                                lowStockBadge: {
                                    enabled: checked === true,
                                    threshold: block.stockGuardrail?.lowStockBadge?.threshold ?? 5,
                                    label: block.stockGuardrail?.lowStockBadge?.label ?? t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'),
                                    tone: block.stockGuardrail?.lowStockBadge?.tone ?? 'warning',
                                },
                            },
                        }), label: t('marketing_automation.stockGuardrail.lowStockBadge', 'Show a low-stock badge') }), _jsx(Input, { type: "number", min: 1, max: 100, value: block.stockGuardrail?.lowStockBadge?.threshold ?? 5, "aria-label": t('marketing_automation.stockGuardrail.badgeThreshold', 'Low-stock badge threshold'), onChange: (event) => onChange({
                            stockGuardrail: {
                                enabled: true,
                                onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide',
                                substituteRule: block.stockGuardrail?.substituteRule ?? 'relations',
                                lowStockBadge: {
                                    enabled: block.stockGuardrail?.lowStockBadge?.enabled !== false,
                                    threshold: Math.min(100, Math.max(1, Number(event.target.value) || 5)),
                                    label: block.stockGuardrail?.lowStockBadge?.label ?? t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'),
                                    tone: block.stockGuardrail?.lowStockBadge?.tone ?? 'warning',
                                },
                            },
                        }) }), _jsx(Input, { value: block.stockGuardrail?.lowStockBadge?.label ?? t('marketing_automation.stockGuardrail.defaultBadge', 'Last items in stock'), "aria-label": t('marketing_automation.stockGuardrail.badgeLabel', 'Low-stock badge label'), onChange: (event) => onChange({
                            stockGuardrail: {
                                enabled: true,
                                onOutOfStock: block.stockGuardrail?.onOutOfStock ?? 'hide',
                                substituteRule: block.stockGuardrail?.substituteRule ?? 'relations',
                                lowStockBadge: {
                                    enabled: block.stockGuardrail?.lowStockBadge?.enabled !== false,
                                    threshold: block.stockGuardrail?.lowStockBadge?.threshold ?? 5,
                                    label: event.target.value,
                                    tone: block.stockGuardrail?.lowStockBadge?.tone ?? 'warning',
                                },
                            },
                        }) })] })) : (_jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.stockGuardrail.needProduct', 'Pick a catalog product to enable stock protection.') }))] }));
}
