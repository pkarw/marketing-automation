'use client';
import * as React from "react";
import { Redo2, Undo2 } from "lucide-react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { CustomerPicker } from "../CustomerPicker.js";
import { EmailComposer } from "../EmailComposer.js";
import { starterTemplate, type StarterTemplateKey } from "../../lib/email/starter-templates.js";
import { EMAIL_LOCALES, type BrandKit, type EmailBlockType, type EmailDocumentV1, type EmailLocale, type ColumnLayoutPreset } from "../../lib/email/schema.js";
import { activeCopy, copyLocaleFromDefault, documentHasUnsubscribe, duplicateBlock, emptyBlock, emptySection, insertBlock, moveBlock, removeBlock, resetLocale, setEditorMode, updateBlock, withFooter, writeLocaleField, } from "../../lib/email/document-edit.js";
import { EmailBlockPalette } from "./EmailBlockPalette.js";
import { EmailCanvas } from "./EmailCanvas.js";
import { EmailBlockInspector } from "./EmailBlockInspector.js";
import { substitutePreviewSamples } from "../../lib/email/preview-samples.js";
import { useBrandKit } from "./useBrandKit.js";
import { useMarketingCapabilities } from "./useMarketingCapabilities.js";
import { PreviewFrame } from "./PreviewFrame.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import type { VisibilityPersona } from "../../lib/engine/visibility.js";
import type { ErpPreviewResult } from "./ErpBlockPreview.js";
const ERP_KINDS = ['erp_quote_summary', 'erp_invoice_status', 'erp_shipment_tracking', 'erp_recurring_order', 'erp_catalog_live_sku'] as const;
export function EmailStudio({ document, onChange, brandKit, hasCatalog, hasAttachments, campaignId, variantId, onTestSend, testSending = false, }: {
    document: EmailDocumentV1;
    onChange: (document: EmailDocumentV1) => void;
    brandKit?: BrandKit | null;
    hasCatalog?: boolean;
    hasAttachments?: boolean;
    campaignId?: string | null;
    variantId?: string | null;
    onTestSend?: (locale: EmailLocale, variantId: string | null) => void;
    testSending?: boolean;
}) {
    const t = useT();
    const loadedKit = useBrandKit();
    const activeKit = brandKit ?? loadedKit;
    const capabilities = useMarketingCapabilities();
    const catalogOn = hasCatalog ?? capabilities.hasCatalog;
    const attachmentsOn = hasAttachments ?? capabilities.hasAttachments;
    const [locale, setLocale] = React.useState<EmailLocale>(document.defaultLocale);
    const [selectedId, setSelectedId] = React.useState<string | null>(null);
    const [frame, setFrame] = React.useState<600 | 375>(600);
    const [previewHtml, setPreviewHtml] = React.useState('');
    const [drawer, setDrawer] = React.useState(false);
    const [pendingMode, setPendingMode] = React.useState<'blocks' | 'html' | null>(null);
    const [customerId, setCustomerId] = React.useState('');
    const [personaKey, setPersonaKey] = React.useState('all');
    const [showHidden, setShowHidden] = React.useState(false);
    const [erpMode, setErpMode] = React.useState<'sample' | 'fallback' | 'live'>('sample');
    const [erpPreviewByKind, setErpPreviewByKind] = React.useState<Record<string, ErpPreviewResult | null>>({});
    const persona: VisibilityPersona | null = personaKey === 'all' ? null : personaKey === 'vip-pl'
        ? { customerGroups: ['Hurtownicy VIP'], locale: 'pl', rfm: 'Champions' }
        : { locale: personaKey };
    const past = React.useRef<EmailDocumentV1[]>([]);
    const future = React.useRef<EmailDocumentV1[]>([]);
    const [, remember] = React.useState(0);
    const change = (next: EmailDocumentV1) => {
        past.current = [...past.current, document].slice(-50);
        future.current = [];
        onChange(next);
        remember((value) => value + 1);
    };
    const undo = () => {
        const previous = past.current.pop();
        if (!previous)
            return;
        future.current.push(document);
        onChange(previous);
        remember((value) => value + 1);
    };
    const redo = () => {
        const next = future.current.pop();
        if (!next)
            return;
        past.current.push(document);
        onChange(next);
        remember((value) => value + 1);
    };
    React.useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const target = event.target;
            if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable))
                return;
            if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z')
                return;
            event.preventDefault();
            if (event.shiftKey)
                redo();
            else
                undo();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });
    const copy = activeCopy(document, locale);
    const selected = copy.sections.flatMap((section) => section.columns.flatMap((column) => column.blocks)).find((block) => block.id === selectedId) ?? null;
    const writeSections = (sections: typeof copy.sections) => {
        change(writeLocaleField(document, locale, { sections }));
    };
    React.useEffect(() => {
        const handle = window.setTimeout(() => {
            const path = campaignId
                ? `/api/marketing_automation/campaigns/${campaignId}/render`
                : '/api/marketing_automation/emails/preview';
            void apiCall<{
                html?: string;
            }>(path, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    document,
                    locale,
                    subjectEntityId: customerId || undefined,
                    variantId: variantId ?? undefined,
                    preheader: copy.preheader,
                }),
            }).then((result) => {
                if (result.ok && result.result?.html)
                    setPreviewHtml(result.result.html);
            });
        }, 400);
        return () => window.clearTimeout(handle);
    }, [document, locale, customerId, campaignId, variantId, copy.preheader]);
    React.useEffect(() => {
        let cancelled = false;
        const simulator = erpMode;
        const customer = erpMode === 'live' ? (customerId || null) : null;
        void Promise.all(ERP_KINDS.map(async (kind) => {
            const result = await apiCall<ErpPreviewResult>('/api/marketing_automation/erp/preview', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ kind, customerId: customer, simulator }),
            });
            return [kind, result.ok && result.result ? result.result : { data: null, fallback: true }] as const;
        })).then((entries) => {
            if (!cancelled)
                setErpPreviewByKind(Object.fromEntries(entries));
        });
        return () => { cancelled = true; };
    }, [erpMode, customerId]);
    const confirmMode = () => {
        if (!pendingMode)
            return;
        change(setEditorMode(document, pendingMode));
        setPendingMode(null);
    };
    return (<div className="flex h-full min-h-0 flex-col">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" aria-label={t('marketing_automation.canvas.undo', 'Undo')} disabled={past.current.length === 0} onClick={undo}><Undo2 className="h-4 w-4"/></Button>
        <Button type="button" variant="outline" size="sm" aria-label={t('marketing_automation.canvas.redo', 'Redo')} disabled={future.current.length === 0} onClick={redo}><Redo2 className="h-4 w-4"/></Button>
        <div className="flex rounded-md border border-border">
          <Button type="button" variant={document.editorMode === 'blocks' ? 'default' : 'outline'} size="sm" onClick={() => document.editorMode === 'html' && setPendingMode('blocks')}>
            {t('marketing_automation.studio.mode.blocks', 'Visual (Blocks)')}
          </Button>
          <Button type="button" variant={document.editorMode === 'html' ? 'default' : 'outline'} size="sm" onClick={() => document.editorMode === 'blocks' && setPendingMode('html')}>
            {t('marketing_automation.studio.mode.html', 'HTML code')}
          </Button>
        </div>
        <LocaleBar document={document} locale={locale} onSelect={setLocale}/>
        <div className="ml-auto flex gap-1">
          <Button type="button" variant={frame === 600 ? 'default' : 'outline'} size="sm" onClick={() => setFrame(600)}>{t('marketing_automation.studio.desktop', 'Desktop')}</Button>
          <Button type="button" variant={frame === 375 ? 'default' : 'outline'} size="sm" onClick={() => setFrame(375)}>{t('marketing_automation.studio.mobile', 'Mobile')}</Button>
          {document.editorMode === 'blocks' ? (<Button type="button" variant="outline" size="sm" onClick={() => setDrawer(true)}>{t('marketing_automation.studio.previewHtml', 'Preview HTML')}</Button>) : null}
        </div>
      </div>
      {copy.inherited ? (<div className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted px-3 py-2 text-sm text-foreground">
          <span>{t('marketing_automation.studio.locale.inherited', 'This language inherits the default. Nothing is saved for it until you copy it.')}</span>
          <Button type="button" size="sm" onClick={() => change(copyLocaleFromDefault(document, locale))}>
            {t('marketing_automation.studio.locale.copy', 'Copy from default & edit')}
          </Button>
        </div>) : locale !== document.defaultLocale ? (<div className="mb-2">
          <Button type="button" variant="outline" size="sm" onClick={() => change(resetLocale(document, locale))}>
            {t('marketing_automation.studio.locale.reset', 'Reset to inherited')}
          </Button>
        </div>) : null}
      {!documentHasUnsubscribe(document) ? (<div className="mb-2 flex items-center justify-between gap-2 rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-text">
          <span>{t('marketing_automation.studio.unsubscribeMissing', 'This email does not include {{unsubscribeUrl}}. A send without it is blocked.')}</span>
          <Button type="button" size="sm" onClick={() => change(withFooter(document))}>
            {t('marketing_automation.studio.addFooter', 'Add default footer')}
          </Button>
        </div>) : null}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div data-tour="marketing_automation.studio.persona-preview" className="contents">
        <Select value={personaKey} onValueChange={setPersonaKey}>
          <SelectTrigger className="w-64" aria-label={t('marketing_automation.emailStudio.visibility.previewAs', 'Preview as persona / segment')}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('marketing_automation.emailStudio.visibility.previewAll', 'Everyone (edit view)')}</SelectItem>
            <SelectItem value="vip-pl">{t('marketing_automation.emailStudio.visibility.previewVip', 'Group: VIP wholesalers · RFM Champions · PL')}</SelectItem>
            <SelectItem value="pl">PL</SelectItem>
            <SelectItem value="en">EN</SelectItem>
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" size="sm" onClick={() => setShowHidden((value) => !value)}>
          {showHidden ? t('marketing_automation.emailStudio.visibility.hideGhosts', 'Hide hidden blocks') : t('marketing_automation.emailStudio.visibility.showGhosts', 'Show hidden as faded')}
        </Button>
        <CustomerPicker value={customerId} onChange={(id) => setCustomerId(id)}/>
        {onTestSend ? (<Button type="button" variant="outline" disabled={testSending} onClick={() => onTestSend(locale, variantId ?? null)}>
            {t('marketing_automation.testSend.run', 'Send a test to me')}
          </Button>) : null}
        </div>
      </div>
      {document.editorMode === 'html' ? (<div className="min-h-0 flex-1">
          <EmailComposer value={{ subject: copy.subject, bodyHtml: copy.bodyHtml }} showSubject onChange={(next) => change(writeLocaleField(document, locale, { subject: next.subject, bodyHtml: next.bodyHtml }))}/>
        </div>) : (<div className="flex min-h-0 flex-1 border border-border">
          <div data-tour="marketing_automation.studio.blocks-palette">
          <EmailBlockPalette onAddBlock={(type) => {
                const section = copy.sections[0] ?? emptySection('100');
                const sections = copy.sections.length ? copy.sections : [section];
                writeSections(insertBlock(sections, sections[0].id, 0, emptyBlock(type as EmailBlockType), null));
            }} onAddSection={(layout: ColumnLayoutPreset) => writeSections([...copy.sections, emptySection(layout)])} onUseStarter={(key) => change({ ...starterTemplate(key as StarterTemplateKey), editorMode: 'blocks' })}/>
          </div>
          <EmailCanvas brandKit={activeKit} subject={copy.subject} preheader={copy.preheader} sections={copy.sections} width={frame} selectedBlockId={selectedId} onSubject={(subject) => change(writeLocaleField(document, locale, { subject }))} onPreheader={(preheader) => change(writeLocaleField(document, locale, { preheader }))} onSelect={setSelectedId} onDropBlock={(sectionId, columnIndex, type) => {
                if (type.startsWith('move:')) {
                    const blockId = type.slice('move:'.length);
                    const located = copy.sections.flatMap((section) => section.columns.flatMap((column) => column.blocks)).find((block) => block.id === blockId);
                    if (!located)
                        return;
                    writeSections(insertBlock(removeBlock(copy.sections, blockId), sectionId, columnIndex, located, null));
                    return;
                }
                writeSections(insertBlock(copy.sections, sectionId, columnIndex, emptyBlock(type as EmailBlockType), null));
            }} onMove={(blockId, direction) => writeSections(moveBlock(copy.sections, blockId, direction))} onDuplicate={(blockId) => writeSections(duplicateBlock(copy.sections, blockId))} onRemoveBlock={(blockId) => writeSections(removeBlock(copy.sections, blockId))} onRemoveSection={(sectionId) => writeSections(copy.sections.filter((section) => section.id !== sectionId))} persona={persona} showHidden={showHidden} erpMode={erpMode} onErpMode={setErpMode} erpPreviewByKind={erpPreviewByKind}/>
          <EmailBlockInspector block={selected} brandKit={activeKit} hasCatalog={catalogOn} hasAttachments={attachmentsOn} onChange={(patch) => selected && writeSections(updateBlock(copy.sections, selected.id, patch))} onRemove={() => selected && writeSections(removeBlock(copy.sections, selected.id))}/>
        </div>)}
      {drawer ? (<div className="fixed inset-0 z-50 flex justify-end bg-background/40">
          <div className="flex h-full w-[640px] max-w-full flex-col bg-card p-4 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-sm font-medium">{t('marketing_automation.studio.previewHtml', 'Preview HTML')}</div>
              <Button type="button" variant="outline" onClick={() => setDrawer(false)}>{t('marketing_automation.composer.done', 'Done')}</Button>
            </div>
            <PreviewFrame title={t('marketing_automation.studio.previewHtml', 'Preview HTML')} className="min-h-0 flex-1 rounded-md border border-border" html={substitutePreviewSamples(previewHtml)}/>
          </div>
        </div>) : null}
      {pendingMode ? (<div className="fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4">
          <div className="max-w-md rounded-xl border border-border bg-card p-4 shadow-xl">
            <p className="text-sm text-foreground">
              {pendingMode === 'blocks'
                ? t('marketing_automation.studio.mode.confirmToBlocks', 'Your HTML stays saved. Visual mode starts a separate block layout and does not convert the HTML into blocks.')
                : t('marketing_automation.studio.mode.confirmToHtml', 'Your blocks stay saved. The HTML editor will not try to read that HTML back into blocks.')}
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPendingMode(null)}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
              <Button type="button" onClick={confirmMode}>{t('marketing_automation.studio.mode.switch', 'Switch')}</Button>
            </div>
          </div>
        </div>) : null}
    </div>);
}
function LocaleBar({ document, locale, onSelect, }: {
    document: EmailDocumentV1;
    locale: EmailLocale;
    onSelect: (locale: EmailLocale) => void;
}) {
    const t = useT();
    return (<div className="flex gap-1">
      {EMAIL_LOCALES.map((item) => {
            const filled = item === document.defaultLocale || Boolean(document.localeOverrides?.[item]);
            return (<button key={item} type="button" className={['rounded-full border px-2 py-1 text-xs', locale === item ? 'border-primary text-foreground' : 'border-border text-muted-foreground'].join(' ')} onClick={() => onSelect(item)}>
            <span className={['mr-1 inline-block h-2 w-2 rounded-full', filled ? 'bg-status-success-solid' : 'border border-border'].join(' ')}/>
            {item === document.defaultLocale
                    ? t('marketing_automation.studio.locale.default', '{locale} (default)').replace('{locale}', item.toUpperCase())
                    : item.toUpperCase()}
          </button>);
        })}
    </div>);
}
