'use client';
import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { COPY_PLACEHOLDERS } from "../../lib/interpolate.js";
import type { BrandKit, EmailBlock } from "../../lib/email/schema.js";
export function EmailBlockInspector({ block, brandKit, hasCatalog, hasAttachments, onChange, onRemove, }: {
    block: EmailBlock | null;
    brandKit?: BrandKit | null;
    hasCatalog: boolean;
    hasAttachments: boolean;
    onChange: (patch: Record<string, unknown>) => void;
    onRemove: () => void;
}) {
    const t = useT();
    if (!block) {
        return (<aside className="w-80 shrink-0 border-l border-border p-3 text-sm text-muted-foreground">
        {t('marketing_automation.studio.inspector.empty', 'Select a block to edit it.')}
      </aside>);
    }
    return (<aside className="flex w-80 shrink-0 flex-col gap-3 overflow-auto border-l border-border p-3">
      <div className="text-sm font-medium text-foreground">{t(`marketing_automation.studio.block.${block.type}`, block.type)}</div>
      <VariablePicker onInsert={(token) => insertInto(block, token, onChange)}/>
      {block.type === 'heading' || block.type === 'text' ? (<Textarea value={block.text} onChange={(event) => onChange({ text: event.target.value })}/>) : null}
      {block.type === 'image' ? (<ImageFields block={block} hasAttachments={hasAttachments} onChange={onChange}/>) : null}
      {block.type === 'button' ? (<>
          <Input value={block.label} aria-label={t('marketing_automation.studio.field.label', 'Label')} onChange={(event) => onChange({ label: event.target.value })}/>
          <Input value={block.href} aria-label={t('marketing_automation.studio.field.url', 'URL')} onChange={(event) => onChange({ href: event.target.value })}/>
        </>) : null}
      {block.type === 'product_card' ? (<ProductFields block={block} hasCatalog={hasCatalog} onChange={onChange}/>) : null}
      {block.type === 'footer' ? (<>
          <Input value={block.companyLine} aria-label={t('marketing_automation.studio.field.company', 'Company')} onChange={(event) => onChange({ companyLine: event.target.value })}/>
          <Input value={block.unsubscribeLabel} aria-label={t('marketing_automation.studio.field.unsubscribe', 'Unsubscribe label')} onChange={(event) => onChange({ unsubscribeLabel: event.target.value })}/>
        </>) : null}
      {block.type === 'social' ? (<label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={block.useBrandKitLinks} onChange={(event) => onChange({ useBrandKitLinks: event.target.checked })}/>
          {t('marketing_automation.studio.field.useBrandSocials', 'Use brand kit social links')}
        </label>) : null}
      {brandKit ? (<div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{t('marketing_automation.studio.inspector.inherits', 'Inherits the brand kit')}</span>
          <button type="button" title={t('marketing_automation.studio.inspector.reset', 'Reset to the brand kit')} onClick={() => onChange({ styleOverrides: undefined })}>
            <RotateCcw className="h-3.5 w-3.5"/>
          </button>
        </div>) : null}
      <Button type="button" variant="outline" onClick={onRemove}>{t('marketing_automation.action.removeNode', 'Remove')}</Button>
    </aside>);
}
function VariablePicker({ onInsert }: {
    onInsert: (token: string) => void;
}) {
    const t = useT();
    return (<label className="block text-xs text-muted-foreground">
      {t('marketing_automation.studio.variable', 'Variable')}
      <select className="mt-1 w-full rounded-md border border-border bg-card px-2 py-1 text-sm text-foreground" value="" onChange={(event) => { if (event.target.value)
        onInsert(event.target.value); }}>
        <option value="">{t('marketing_automation.studio.variablePlaceholder', 'Insert a variable')}</option>
        {COPY_PLACEHOLDERS.map((token) => (<option key={token} value={token}>{token}</option>))}
        <option value='{{customer.displayName | default: "there"}}'>{t('marketing_automation.studio.variableDefault', 'Name, or “there”')}</option>
      </select>
    </label>);
}
function insertInto(block: EmailBlock, token: string, onChange: (patch: Record<string, unknown>) => void) {
    if (block.type === 'heading' || block.type === 'text')
        onChange({ text: `${block.text}${token}` });
    else if (block.type === 'button')
        onChange({ label: `${block.label}${token}` });
    else if (block.type === 'footer')
        onChange({ unsubscribeLabel: block.unsubscribeLabel.includes('{{') ? block.unsubscribeLabel : `${block.unsubscribeLabel} ${token}` });
}
function ImageFields({ block, hasAttachments, onChange, }: {
    block: Extract<EmailBlock, {
        type: 'image';
    }>;
    hasAttachments: boolean;
    onChange: (patch: Record<string, unknown>) => void;
}) {
    const t = useT();
    const [hint, setHint] = React.useState(false);
    return (<>
      <Input value={block.src} aria-label={t('marketing_automation.studio.field.url', 'URL')} placeholder={t('marketing_automation.studio.field.url', 'URL')} onChange={(event) => onChange({ src: event.target.value })}/>
      <Input value={block.alt} aria-label={t('marketing_automation.studio.field.alt', 'Alt text')} onChange={(event) => onChange({ alt: event.target.value })}/>
      {hasAttachments ? (<input type="file" accept="image/*" aria-label={t('marketing_automation.studio.upload', 'Upload an image')} onChange={(event) => {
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
                    const payload = await response.json() as {
                        url?: string;
                    };
                    if (payload.url)
                        onChange({ src: payload.url });
                    else
                        setHint(true);
                }).catch(() => setHint(true));
            }}/>) : null}
      {hint || !hasAttachments ? (<p className="text-xs text-muted-foreground">{t('marketing_automation.studio.uploadFallback', 'Paste an image URL. File upload is not available here.')}</p>) : null}
    </>);
}
function ProductFields({ block, hasCatalog, onChange, }: {
    block: Extract<EmailBlock, {
        type: 'product_card';
    }>;
    hasCatalog: boolean;
    onChange: (patch: Record<string, unknown>) => void;
}) {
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
            const payload = await response.json() as {
                items?: Array<{
                    id?: string;
                    name?: string;
                    price?: string;
                    imageUrl?: string;
                    url?: string;
                }>;
            };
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
    return (<>
      {hasCatalog ? (<div className="flex gap-1">
          <Input value={query} aria-label={t('marketing_automation.studio.productSearch', 'Search the catalog')} onChange={(event) => setQuery(event.target.value)}/>
          <Button type="button" variant="outline" onClick={() => void search()}>{t('marketing_automation.studio.productRefresh', 'Refresh')}</Button>
        </div>) : (<p className="text-xs text-muted-foreground">{t('marketing_automation.studio.productManual', 'No product catalog is connected. Fill the card in by hand.')}</p>)}
      {hint ? <p className="text-xs text-muted-foreground">{t('marketing_automation.studio.productManual', 'No product catalog is connected. Fill the card in by hand.')}</p> : null}
      <Input value={block.title} aria-label={t('marketing_automation.studio.field.title', 'Title')} onChange={(event) => onChange({ title: event.target.value })}/>
      <Input value={block.priceText} aria-label={t('marketing_automation.studio.field.price', 'Price')} onChange={(event) => onChange({ priceText: event.target.value })}/>
      <Input value={block.imageUrl ?? ''} aria-label={t('marketing_automation.studio.field.image', 'Image URL')} onChange={(event) => onChange({ imageUrl: event.target.value })}/>
      <Input value={block.ctaLabel} aria-label={t('marketing_automation.studio.field.cta', 'Button label')} onChange={(event) => onChange({ ctaLabel: event.target.value })}/>
      <Input value={block.ctaUrl} aria-label={t('marketing_automation.studio.field.url', 'URL')} onChange={(event) => onChange({ ctaUrl: event.target.value })}/>
    </>);
}
