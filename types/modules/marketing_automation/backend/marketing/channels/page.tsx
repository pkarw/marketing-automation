'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { analyzeSms, toGsm7 } from "../../../lib/engine/sms-segments.js";
export default function ChannelsPage() {
    const t = useT();
    const [body, setBody] = React.useState('Czesc {{customer.firstName}}');
    const stats = analyzeSms(body);
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <h1 className="mb-3 text-lg font-semibold">{t('marketing_automation.channels.title', 'SMS channel')}</h1>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Textarea value={body} onChange={(event) => setBody(event.target.value)}/>
            <p className="text-sm">{stats.encoding} · {stats.length} · {stats.segments}</p>
            <Button type="button" variant="outline" onClick={() => setBody(toGsm7(body))}>
              {t('marketing_automation.channels.toGsm7', 'Convert to GSM-7')}
            </Button>
          </div>
          <div className="rounded-3xl border p-4">
            <p className="text-sm">{body}</p>
          </div>
        </div>
      </PageBody>
    </Page>);
}
