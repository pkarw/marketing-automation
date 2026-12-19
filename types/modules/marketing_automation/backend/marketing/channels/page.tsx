'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { analyzeSms, toGsm7 } from "../../../lib/engine/sms-segments.js";
import { substitutePreviewSamples } from "../../../lib/email/preview-samples.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type Channel = {
    provider: 'twilio' | 'vonage' | 'custom';
    senderId: string;
    quietHoursEnabled: boolean;
    quietStart: string;
    quietEnd: string;
    connected: boolean;
};
export default function ChannelsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('channels');
    const [channel, setChannel] = React.useState<Channel | null>(null);
    const [body, setBody] = React.useState('Hello {{customer.firstName}}');
    const preview = substitutePreviewSamples(body);
    const stats = analyzeSms(preview);
    React.useEffect(() => {
        void apiCall<Channel>('/api/marketing_automation/channels').then((result) => {
            if (result.ok && result.result)
                setChannel(result.result);
        });
    }, []);
    if (!channel)
        return <Page><PageBody><MarketingSubNav items={SETTINGS_TABS}/></PageBody></Page>;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <h1 className="mb-3 text-lg font-semibold">{t('marketing_automation.channels.title', 'SMS channel')}</h1>
        <div className="mb-4 flex items-center gap-2">
          <StatusBadge variant={channel.connected ? 'success' : 'warning'}>
            {channel.connected ? t('marketing_automation.channels.connected', 'Connected') : t('marketing_automation.channels.disconnected', 'Not connected')}
          </StatusBadge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <Label>{t('marketing_automation.channels.provider', 'Provider')}</Label>
            <SegmentedControl value={channel.provider} onValueChange={(provider) => setChannel({ ...channel, provider: provider as Channel['provider'] })}>
              <SegmentedControlItem value="twilio">Twilio</SegmentedControlItem>
              <SegmentedControlItem value="vonage">Vonage</SegmentedControlItem>
              <SegmentedControlItem value="custom">{t('marketing_automation.channels.custom', 'Custom')}</SegmentedControlItem>
            </SegmentedControl>
            <Label>{t('marketing_automation.channels.senderId', 'Sender ID')}</Label>
            <Input value={channel.senderId} onChange={(event) => setChannel({ ...channel, senderId: event.target.value })}/>
            <SwitchField label={t('marketing_automation.channels.quietHours', 'Quiet hours')} checked={channel.quietHoursEnabled} onCheckedChange={(checked) => setChannel({ ...channel, quietHoursEnabled: checked === true })}/>
            <div className="grid grid-cols-2 gap-2">
              <Input value={channel.quietStart} onChange={(event) => setChannel({ ...channel, quietStart: event.target.value })}/>
              <Input value={channel.quietEnd} onChange={(event) => setChannel({ ...channel, quietEnd: event.target.value })}/>
            </div>
            <Button onClick={() => { void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(channel) })); }}>{t('marketing_automation.channels.save', 'Save')}</Button>
            <Textarea value={body} onChange={(event) => setBody(event.target.value)}/>
            <p className="text-sm">{stats.encoding} · {stats.length}/{stats.perSegment} · {stats.segments}</p>
            <Button type="button" variant="outline" onClick={() => setBody(toGsm7(body))}>{t('marketing_automation.channels.toGsm7', 'Convert to GSM-7')}</Button>
            <Button type="button" variant="outline" onClick={() => { void apiCall('/api/marketing_automation/channels', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: body }) }); }}>{t('marketing_automation.channels.testSend', 'Test send')}</Button>
          </div>
          <div className="rounded-3xl border p-4">
            <div className="ml-auto max-w-[80%] rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground">{preview}</div>
          </div>
        </div>
      </PageBody>
    </Page>);
}
