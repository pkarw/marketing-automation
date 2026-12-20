'use client';
import * as React from "react";
import { useRouter } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { CONTENT_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { TourTriggerButton } from "../../../components/TourTriggerButton.js";
import { tourAnchorProps } from "@open-mercato/shared/lib/guided-tours/anchor";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { AiDraftBadge } from "../../../components/ai/AiDraftBadge.js";
import { emptyBlocksDocument } from "../../../lib/email/document-edit.js";
import { STARTER_TEMPLATE_KEYS, starterTemplate } from "../../../lib/email/starter-templates.js";
type Saved = {
    id: string;
    name: string;
    key: string | null;
    origin: 'ai' | 'mcp' | null;
    reviewedAt: string | null;
    document: unknown;
};
export default function EmailTemplatesPage() {
    const t = useT();
    const router = useRouter();
    const [items, setItems] = React.useState<Saved[]>([]);
    const runMutation = useMarketingMutation('email-templates');
    const load = React.useCallback(() => {
        void apiCall<{
            items?: Saved[];
        }>('/api/marketing_automation/email-templates').then((result) => {
            if (result.ok)
                setItems(result.result?.items ?? []);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const createFrom = async (name: string, key: string | null, document: unknown) => {
        try {
            const created = await runMutation(() => apiCallOrThrow<{
                id: string;
            }>('/api/marketing_automation/email-templates', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ name, key, document }),
            }));
            if (created.result?.id)
                router.push(`/backend/marketing/email-templates/${created.result.id}`);
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    return (<Page>
      <PageBody>
        <MarketingSubNav items={CONTENT_TABS}/>
        <div className="mb-3 flex justify-end gap-2">
          <TourTriggerButton tourId="marketing_automation.email-studio"/>
          <Button type="button" onClick={() => void createFrom(t('marketing_automation.studio.template.newName', 'New template'), null, emptyBlocksDocument())} {...tourAnchorProps('marketing_automation.templates.list-or-create')}>
            {t('marketing_automation.studio.template.new', '+ New template')}
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {STARTER_TEMPLATE_KEYS.map((key) => (<article key={key} className="rounded-md border border-border p-3">
              <div className="mb-2 flex items-center gap-2">
                <div className="text-sm font-medium text-foreground">{t(`marketing_automation.studio.starter.${key}`, key)}</div>
                <StatusBadge variant="neutral">{t('marketing_automation.studio.badge.builtin', 'Built-in')}</StatusBadge>
              </div>
              <Button type="button" size="sm" onClick={() => void createFrom(t(`marketing_automation.studio.starter.${key}`, key), key, starterTemplate(key))}>
                {t('marketing_automation.studio.template.use', 'Use')}
              </Button>
            </article>))}
          {items.length === 0 ? (<p className="text-sm text-muted-foreground md:col-span-3">{t('marketing_automation.studio.template.empty', 'No custom templates yet. Use a starter, or create a blank one.')}</p>) : null}
          {items.map((item) => (<article key={item.id} className="rounded-md border border-border p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <div className="text-sm font-medium text-foreground">{item.name}</div>
                <StatusBadge variant="info">{t('marketing_automation.studio.badge.custom', 'Custom')}</StatusBadge>
                <AiDraftBadge origin={item.origin} reviewedAt={item.reviewedAt}/>
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => router.push(`/backend/marketing/email-templates/${item.id}`)}>
                  {t('marketing_automation.action.edit', 'Edit')}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => void createFrom(`${item.name} copy`, item.key, item.document)}>
                  {t('marketing_automation.studio.template.duplicate', 'Duplicate')}
                </Button>
              </div>
            </article>))}
        </div>
      </PageBody>
    </Page>);
}
