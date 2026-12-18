'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { COPY_PLACEHOLDERS } from "../../lib/interpolate.js";
export function EmailBlockInspector({ block, brandKit, hasCatalog, hasAttachments, onChange, onRemove, }) {
    const t = useT();
    if (!block) {
        return (_jsx("aside", { className: "w-80 shrink-0 border-l border-border p-3 text-sm text-muted-foreground", children: t('marketing_automation.studio.inspector.empty', 'Select a block to edit it.') }));
    }
    return (_jsxs("aside", { className: "flex w-80 shrink-0 flex-col gap-3 overflow-auto border-l border-border p-3", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t(`marketing_automation.studio.block.${block.type}`, block.type) }), _jsx(VariablePicker, { onInsert: (token) => insertInto(block, token, onChange) }), block.type === 'heading' || block.type === 'text' ? (_jsx(Textarea, { value: block.text, onChange: (event) => onChange({ text: event.target.value }) })) : null, block.type === 'image' ? (_jsx(ImageFields, { block: block, hasAttachments: hasAttachments, onChange: onChange })) : null, block.type === 'button' ? (_jsxs(_Fragment, { children: [_jsx(Input, { value: block.label, "aria-label": t('marketing_automation.studio.field.label', 'Label'), onChange: (event) => onChange({ label: event.target.value }) }), _jsx(Input, { value: block.href, "aria-label": t('marketing_automation.studio.field.url', 'URL'), onChange: (event) => onChange({ href: event.target.value }) })] })) : null, block.type === 'product_card' ? (_jsx(ProductFields, { block: block, hasCatalog: hasCatalog, onChange: onChange })) : null, block.type === 'footer' ? (_jsxs(_Fragment, { children: [_jsx(Input, { value: block.companyLine, "aria-label": t('marketing_automation.studio.field.company', 'Company'), onChange: (event) => onChange({ companyLine: event.target.value }) }), _jsx(Input, { value: block.unsubscribeLabel, "aria-label": t('marketing_automation.studio.field.unsubscribe', 'Unsubscribe label'), onChange: (event) => onChange({ unsubscribeLabel: event.target.value }) })] })) : null, block.type === 'social' ? (_jsxs("label", { className: "flex items-center gap-2 text-sm text-foreground", children: [_jsx("input", { type: "checkbox", checked: block.useBrandKitLinks, onChange: (event) => onChange({ useBrandKitLinks: event.target.checked }) }), t('marketing_automation.studio.field.useBrandSocials', 'Use brand kit social links')] })) : null, brandKit ? (_jsxs("div", { className: "flex items-center justify-between text-xs text-muted-foreground", children: [_jsx("span", { children: t('marketing_automation.studio.inspector.inherits', 'Inherits the brand kit') }), _jsx("button", { type: "button", title: t('marketing_automation.studio.inspector.reset', 'Reset to the brand kit'), onClick: () => onChange({ styleOverrides: undefined }), children: _jsx(RotateCcw, { className: "h-3.5 w-3.5" }) })] })) : null, _jsx(Button, { type: "button", variant: "outline", onClick: onRemove, children: t('marketing_automation.action.removeNode', 'Remove') })] }));
}
function VariablePicker({ onInsert }) {
    const t = useT();
    return (_jsxs("label", { className: "block text-xs text-muted-foreground", children: [t('marketing_automation.studio.variable', 'Variable'), _jsxs("select", { className: "mt-1 w-full rounded-md border border-border bg-card px-2 py-1 text-sm text-foreground", value: "", onChange: (event) => {
                    if (event.target.value)
                        onInsert(event.target.value);
                }, children: [_jsx("option", { value: "", children: t('marketing_automation.studio.variablePlaceholder', 'Insert a variable') }), COPY_PLACEHOLDERS.map((token) => (_jsx("option", { value: token, children: token }, token))), _jsx("option", { value: '{{customer.displayName | default: "there"}}', children: t('marketing_automation.studio.variableDefault', 'Name, or “there”') })] })] }));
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
    return (_jsxs(_Fragment, { children: [_jsx(Input, { value: block.src, "aria-label": t('marketing_automation.studio.field.url', 'URL'), placeholder: t('marketing_automation.studio.field.url', 'URL'), onChange: (event) => onChange({ src: event.target.value }) }), _jsx(Input, { value: block.alt, "aria-label": t('marketing_automation.studio.field.alt', 'Alt text'), onChange: (event) => onChange({ alt: event.target.value }) }), hasAttachments ? (_jsx("input", { type: "file", accept: "image/*", "aria-label": t('marketing_automation.studio.upload', 'Upload an image'), onChange: (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (!file)
                        return;
                    const body = new FormData();
                    body.set('file', file);
                    void fetch('/api/files', { method: 'POST', body }).then(async (response) => {
                        if (!response.ok) {
                            setHint(true);
                            return;
                        }
                        const payload = await response.json();
                        if (payload.url)
                            onChange({ src: payload.url });
                        else
                            setHint(true);
                    }).catch(() => setHint(true));
                } })) : null, hint || !hasAttachments ? (_jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.studio.uploadFallback', 'Paste an image URL. File upload is not available here.') })) : null] }));
}
function ProductFields({ block, hasCatalog, onChange, }) {
    const t = useT();
    const [query, setQuery] = React.useState('');
    const [hint, setHint] = React.useState(false);
    const search = async () => {
        try {
            const response = await fetch(`/api/catalog/products?search=${encodeURIComponent(query)}`);
            if (!response.ok) {
                setHint(true);
                return;
            }
            const payload = await response.json();
            const product = payload.items?.[0];
            if (!product) {
                setHint(true);
                return;
            }
            onChange({
                productId: product.id ?? null,
                title: product.name ?? block.title,
                priceText: product.price ?? block.priceText,
                imageUrl: product.imageUrl,
                ctaUrl: product.url ?? block.ctaUrl,
            });
        }
        catch {
            setHint(true);
        }
    };
    return (_jsxs(_Fragment, { children: [hasCatalog ? (_jsxs("div", { className: "flex gap-1", children: [_jsx(Input, { value: query, "aria-label": t('marketing_automation.studio.productSearch', 'Search the catalog'), onChange: (event) => setQuery(event.target.value) }), _jsx(Button, { type: "button", variant: "outline", onClick: () => void search(), children: t('marketing_automation.studio.productRefresh', 'Refresh') })] })) : (_jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.studio.productManual', 'No product catalog is connected. Fill the card in by hand.') })), hint ? _jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.studio.productManual', 'No product catalog is connected. Fill the card in by hand.') }) : null, _jsx(Input, { value: block.title, "aria-label": t('marketing_automation.studio.field.title', 'Title'), onChange: (event) => onChange({ title: event.target.value }) }), _jsx(Input, { value: block.priceText, "aria-label": t('marketing_automation.studio.field.price', 'Price'), onChange: (event) => onChange({ priceText: event.target.value }) }), _jsx(Input, { value: block.imageUrl ?? '', "aria-label": t('marketing_automation.studio.field.image', 'Image URL'), onChange: (event) => onChange({ imageUrl: event.target.value }) }), _jsx(Input, { value: block.ctaLabel, "aria-label": t('marketing_automation.studio.field.cta', 'Button label'), onChange: (event) => onChange({ ctaLabel: event.target.value }) }), _jsx(Input, { value: block.ctaUrl, "aria-label": t('marketing_automation.studio.field.url', 'URL'), onChange: (event) => onChange({ ctaUrl: event.target.value }) })] }));
}
