'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useBrandKit } from "../../../../components/email/useBrandKit.js";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../../components/MarketingSubNav.js";
export default function FormStudioPage({ params }: {
    params: {
        id: string;
    };
}) {
    const t = useT();
    const kit = useBrandKit();
    const [title, setTitle] = React.useState('');
    return (<Page>
      <PageBody>
        <MarketingSubNav items={ACQUISITION_TABS}/>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t('marketing_automation.forms.field.title', 'Title')}/>
            <p className="text-xs text-muted-foreground">{params.id}</p>
            <Button>{t('marketing_automation.forms.publish', 'Publish')}</Button>
          </div>
          <div className="rounded-lg border p-6" style={{ background: kit.colors?.background ?? '#fff', color: kit.colors?.text ?? '#111' }}>
            <h2 className="text-lg font-semibold">{title || t('marketing_automation.forms.preview', 'Preview')}</h2>
            <Input className="mt-3" placeholder={t('marketing_automation.forms.field.email', 'Email')}/>
            <Button className="mt-3" style={{ background: kit.colors?.primary }}>{t('marketing_automation.forms.submit', 'Submit')}</Button>
          </div>
        </div>
      </PageBody>
    </Page>);
}
