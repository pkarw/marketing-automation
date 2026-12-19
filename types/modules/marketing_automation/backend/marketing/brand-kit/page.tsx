'use client';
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
import { BODY_FONTS, DEFAULT_BRAND_KIT, HEADING_FONTS, type BrandKit } from "../../../lib/email/schema.js";
import { contrastRatio, meetsWcagAa } from "../../../lib/email/contrast.js";
import { swatchesFromBrand } from "../../../lib/email/color.js";
import { ColorPickerField } from "../../../components/email/ColorPickerField.js";
import { useUnsavedGuard } from "../../../components/useUnsavedGuard.js";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { BrandSwitcher, brandApiSuffix } from "../../../components/BrandSwitcher.js";
import { ImageUrlField } from "../../../components/email/ImageUrlField.js";
import { MediaPickerDialog } from "../../../components/email/MediaPickerDialog.js";
const COLOR_KEYS = ['primary', 'secondary', 'background', 'surface', 'text', 'mutedText', 'link'] as const;
export default function BrandKitPage() {
    const t = useT();
    const [kit, setKit] = React.useState<BrandKit>(DEFAULT_BRAND_KIT);
    const [saved, setSaved] = React.useState(JSON.stringify(DEFAULT_BRAND_KIT));
    const [loading, setLoading] = React.useState(true);
    const [saving, setSaving] = React.useState(false);
    const [frame, setFrame] = React.useState<600 | 375>(600);
    const [picker, setPicker] = React.useState(false);
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const runMutation = useMarketingMutation('brand-kit');
    const dirty = JSON.stringify(kit) !== saved;
    useUnsavedGuard(dirty, () => confirm({ text: t('marketing_automation.studio.unsaved', 'Leave without saving?') }));
    React.useEffect(() => {
        void apiCall<{
            kit?: BrandKit;
        }>(`/api/marketing_automation/brand-kit${brandApiSuffix()}`).then((result) => {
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
    return (<Page>
      <PageBody>
        <BrandSwitcher />
        <MarketingSubNav items={CONTENT_TABS}/>
        <p className="mb-3 text-sm">
          <a className="text-primary underline" href="/backend/marketing/analytics-integrations">{t('marketing_automation.v10.brandKit.utmLink', 'Global UTM auto-tagging lives in Analytics and UTM')}</a>
        </p>
        {loading ? <Spinner /> : (<div className="grid gap-4 lg:grid-cols-[55%_45%]">
            <div className="space-y-3">
              <Card title={t('marketing_automation.studio.brand.logo', 'Logo and name')}>
                <Input value={kit.logoAlt} aria-label={t('marketing_automation.studio.field.alt', 'Alt text')} onChange={(event) => setKit({ ...kit, logoAlt: event.target.value })}/>
                <Button type="button" variant="outline" size="sm" onClick={() => setPicker(true)}>{t('marketing_automation.mediaPicker.open', 'Choose from library')}</Button>
                <MediaPickerDialog open={picker} onOpenChange={setPicker} onPick={(item) => setKit({ ...kit, logoUrl: item.url, logoAlt: item.alt || kit.logoAlt })}/>
                <ImageUrlField value={kit.logoUrl ?? ''} onChange={(url) => setKit({ ...kit, logoUrl: url || null })} allowUpload/>
              </Card>
              <Card title={t('marketing_automation.studio.brand.colors', 'Colors')}>
                {COLOR_KEYS.map((key) => (<ColorPickerField key={key} label={t(`marketing_automation.studio.brand.color.${key}`, key)} value={kit.colors[key] ?? '#2563eb'} swatches={swatchesFromBrand(kit.colors)} onChange={(next) => setKit({ ...kit, colors: { ...kit.colors, [key]: next } })}/>))}
                <ContrastLine ok={meetsWcagAa(textOnSurface)} ratio={textOnSurface} label={t('marketing_automation.studio.brand.contrastText', 'Text on surface')}/>
                <ContrastLine ok={meetsWcagAa(primaryOnSurface, true)} ratio={primaryOnSurface} label={t('marketing_automation.studio.brand.contrastButton', 'Primary on surface')}/>
              </Card>
              <Card title={t('marketing_automation.studio.brand.type', 'Typography and buttons')}>
                <label className="block text-sm text-foreground">
                  {t('marketing_automation.studio.brand.headingFont', 'Heading font')}
                  <select className="mt-1 w-full rounded-md border border-border bg-card px-2 py-1" value={kit.typography.headingFont} onChange={(event) => setKit({ ...kit, typography: { ...kit.typography, headingFont: event.target.value as BrandKit['typography']['headingFont'] } })}>
                    {HEADING_FONTS.map((font) => <option key={font} value={font} style={{ fontFamily: font }}>{t(`marketing_automation.studio.font.${font}`, font)}</option>)}
                  </select>
                </label>
                <label className="block text-sm text-foreground">
                  {t('marketing_automation.studio.brand.bodyFont', 'Body font')}
                  <select className="mt-1 w-full rounded-md border border-border bg-card px-2 py-1" value={kit.typography.bodyFont} onChange={(event) => setKit({ ...kit, typography: { ...kit.typography, bodyFont: event.target.value as BrandKit['typography']['bodyFont'] } })}>
                    {BODY_FONTS.map((font) => <option key={font} value={font} style={{ fontFamily: font }}>{t(`marketing_automation.studio.font.${font}`, font)}</option>)}
                  </select>
                </label>
              </Card>
              <Card title={t('marketing_automation.studio.brand.footer', 'Default footer and socials')}>
                <Input value={kit.footer.companyLine} aria-label={t('marketing_automation.studio.field.company', 'Company')} onChange={(event) => setKit({ ...kit, footer: { ...kit.footer, companyLine: event.target.value } })}/>
                <Input value={kit.footer.addressLine} aria-label={t('marketing_automation.studio.brand.address', 'Address')} onChange={(event) => setKit({ ...kit, footer: { ...kit.footer, addressLine: event.target.value } })}/>
                <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground" onClick={() => setKit(DEFAULT_BRAND_KIT)}>
                  <RotateCcw className="h-3.5 w-3.5"/>
                  {t('marketing_automation.studio.brand.reset', 'Reset to defaults')}
                </button>
              </Card>
              <Button type="button" disabled={saving || !dirty} onClick={() => void save()}>
                {saving ? <Spinner /> : t('marketing_automation.action.save', 'Save')}
              </Button>
            </div>
            <div className="lg:sticky lg:top-4 lg:self-start">
              <div className="mb-2 flex gap-1">
                <Button type="button" size="sm" variant={frame === 600 ? 'default' : 'outline'} onClick={() => setFrame(600)}>{t('marketing_automation.studio.desktop', 'Desktop')}</Button>
                <Button type="button" size="sm" variant={frame === 375 ? 'default' : 'outline'} onClick={() => setFrame(375)}>{t('marketing_automation.studio.mobile', 'Mobile')}</Button>
              </div>
              <div className="mx-auto rounded-md border border-border p-4" style={{ width: frame, background: kit.colors.background, color: kit.colors.text }}>
                <div className="rounded-md p-4" style={{ background: kit.colors.surface }}>
                  {kit.logoUrl ? <img src={kit.logoUrl} alt={kit.logoAlt} style={{ width: kit.logoWidthPx }}/> : <div className="text-sm">{kit.logoAlt || t('marketing_automation.studio.brand.logo', 'Logo and name')}</div>}
                  <div className="mt-3 text-lg" style={{ fontFamily: kit.typography.headingFont }}>{t('marketing_automation.studio.brand.previewHeading', 'A heading')}</div>
                  <p className="mt-2 text-sm" style={{ color: kit.colors.mutedText }}>{t('marketing_automation.studio.brand.previewBody', 'Body text inherits the brand kit.')}</p>
                  <div className="mt-3 inline-block px-3 py-2 text-sm" style={{ background: kit.colors.primary, color: kit.colors.surface, borderRadius: kit.buttonStyle.borderRadiusPx }}>{t('marketing_automation.studio.brand.previewButton', 'Button')}</div>
                  <p className="mt-4 text-xs" style={{ color: kit.colors.mutedText }}>
                    {kit.footer.companyLine} · <a href="https://example.com/unsubscribe">{t('marketing_automation.studio.brand.sampleUnsubscribeLabel', 'Unsubscribe')}</a>
                  </p>
                </div>
              </div>
            </div>
          </div>)}
      </PageBody>
      {ConfirmDialogElement}
    </Page>);
}
function Card({ title, children }: {
    title: string;
    children: React.ReactNode;
}) {
    return (<details open className="rounded-md border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium text-foreground">{title}</summary>
      <div className="mt-3 space-y-2">{children}</div>
    </details>);
}
function ContrastLine({ ok, ratio, label }: {
    ok: boolean;
    ratio: number | null;
    label: string;
}) {
    const t = useT();
    return (<p className={ok ? 'text-sm text-status-success-text' : 'text-sm text-status-warning-text'}>
      {label}: {ratio === null ? '—' : ratio.toFixed(2)} {ok ? t('marketing_automation.studio.brand.aaPass', 'WCAG AA') : t('marketing_automation.studio.brand.aaFail', 'Below WCAG AA')}
    </p>);
}
