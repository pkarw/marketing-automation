'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { CounterInput } from "@open-mercato/ui/primitives/counter-input";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { DurationInput } from "@open-mercato/ui/backend/inputs/DurationInput";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ISSUE_PROMOTION_CODE_DEFAULTS, previewCouponCode } from "../lib/engine/coupon-code.js";
import { SEND_PORTAL_MESSAGE_DEFAULTS, NOTIFY_STAFF_PUSH_DEFAULTS } from "../lib/engine/portal-message.js";
import { substitutePreviewSamples } from "../lib/email/preview-samples.js";
type Values = Record<string, unknown>;
export function IssuePromotionCodeInspector({ values, onChange }: {
    values: Values;
    onChange: (next: Values) => void;
}) {
    const t = useT();
    const [items, setItems] = React.useState<Array<{
        id: string;
        name: string;
        active: boolean;
    }>>([]);
    const [search, setSearch] = React.useState('');
    React.useEffect(() => {
        void apiCall<{
            items?: Array<{
                id: string;
                name: string;
                active: boolean;
            }>;
        }>(`/api/marketing_automation/promotions?search=${encodeURIComponent(search)}`).then((result) => {
            if (result.ok)
                setItems(result.result?.items ?? []);
        });
    }, [search]);
    const prefix = typeof values.prefix === 'string' ? values.prefix : ISSUE_PROMOTION_CODE_DEFAULTS.prefix;
    const randomLength = typeof values.randomLength === 'number' ? values.randomLength : ISSUE_PROMOTION_CODE_DEFAULTS.randomLength;
    const expires = typeof values.expiresInMinutes === 'number' ? values.expiresInMinutes : ISSUE_PROMOTION_CODE_DEFAULTS.expiresInMinutes;
    return (<div className="space-y-3">
      <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('marketing_automation.journey.steps.issuePromotionCode.promotionLabel', 'Search promotions')}/>
      <Select value={typeof values.promotionId === 'string' ? values.promotionId : ''} onValueChange={(promotionId) => onChange({ ...values, promotionId })}>
        <SelectTrigger aria-label={t('marketing_automation.journey.steps.issuePromotionCode.promotionLabel', 'Search promotions')}><SelectValue /></SelectTrigger>
        <SelectContent>
          {items.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Input value={prefix} onChange={(event) => onChange({ ...values, prefix: event.target.value.toUpperCase() })} aria-label={t('marketing_automation.journey.steps.issuePromotionCode.prefix', 'Code prefix')}/>
      <Select value={String(randomLength)} onValueChange={(value) => onChange({ ...values, randomLength: Number(value) })}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="5">5</SelectItem>
          <SelectItem value="6">6</SelectItem>
          <SelectItem value="8">8</SelectItem>
        </SelectContent>
      </Select>
      <DurationInput aria-label={t('marketing_automation.journey.steps.issuePromotionCode.expiry', 'Code validity')} value={`${Math.max(1, Math.round(expires / 60))}h`} onChange={(next) => {
            const match = /^(\d+)(m|h|d)$/.exec(next.trim());
            if (!match)
                return;
            const minutes = match[2] === 'd' ? Number(match[1]) * 1440 : match[2] === 'h' ? Number(match[1]) * 60 : Number(match[1]);
            onChange({ ...values, expiresInMinutes: minutes });
        }}/>
      <CounterInput value={typeof values.maxUsesPerCustomer === 'number' ? values.maxUsesPerCustomer : 1} min={1} max={10} onChange={(maxUsesPerCustomer) => onChange({ ...values, maxUsesPerCustomer })}/>
      <SwitchField checked={values.dedupe !== false} onCheckedChange={(checked) => onChange({ ...values, dedupe: checked === true })} label={t('marketing_automation.journey.steps.issuePromotionCode.dedupeHint', 'Reuse an unused code from this campaign')}/>
      <SegmentedControl value={values.exhaustedPolicy === 'stop' ? 'stop' : 'skip'} onValueChange={(exhaustedPolicy) => onChange({ ...values, exhaustedPolicy })}>
        <SegmentedControlItem value="skip">{t('marketing_automation.journey.steps.issuePromotionCode.skip', 'Skip and continue')}</SegmentedControlItem>
        <SegmentedControlItem value="stop">{t('marketing_automation.journey.steps.issuePromotionCode.stop', 'Stop and notify')}</SegmentedControlItem>
      </SegmentedControl>
      <div className="rounded-md border border-border p-2 text-sm">
        {previewCouponCode(prefix, randomLength)}
      </div>
    </div>);
}
export function SendPortalMessageInspector({ values, onChange }: {
    values: Values;
    onChange: (next: Values) => void;
}) {
    const t = useT();
    const [frame, setFrame] = React.useState<'desktop' | 'mobile'>('desktop');
    const title = substitutePreviewSamples(typeof values.title === 'string' ? values.title : '');
    const body = substitutePreviewSamples(typeof values.body === 'string' ? values.body : '');
    return (<div className="space-y-3">
      <SegmentedControl value={typeof values.placement === 'string' ? values.placement : SEND_PORTAL_MESSAGE_DEFAULTS.placement} onValueChange={(placement) => onChange({ ...values, placement })}>
        <SegmentedControlItem value="home">{t('marketing_automation.journey.steps.sendPortalMessage.home', 'Home')}</SegmentedControlItem>
        <SegmentedControlItem value="dashboard">{t('marketing_automation.journey.steps.sendPortalMessage.dashboard', 'Dashboard')}</SegmentedControlItem>
        <SegmentedControlItem value="both">{t('marketing_automation.journey.steps.sendPortalMessage.both', 'Both')}</SegmentedControlItem>
      </SegmentedControl>
      <Input value={typeof values.title === 'string' ? values.title : ''} onChange={(event) => onChange({ ...values, title: event.target.value })} aria-label={t('marketing_automation.journey.steps.sendPortalMessage.titleField', 'Headline')}/>
      <Textarea value={typeof values.body === 'string' ? values.body : ''} maxLength={240} onChange={(event) => onChange({ ...values, body: event.target.value })}/>
      <p className="text-xs text-muted-foreground">{t('marketing_automation.journey.steps.sendPortalMessage.noAccount', 'Contacts without a portal account are skipped.')}</p>
      <SegmentedControl value={frame} onValueChange={(value) => setFrame(value as 'desktop' | 'mobile')}>
        <SegmentedControlItem value="desktop">Desktop</SegmentedControlItem>
        <SegmentedControlItem value="mobile">Mobile</SegmentedControlItem>
      </SegmentedControl>
      <div className="rounded-md border border-border p-3" style={{ maxWidth: frame === 'mobile' ? 375 : '100%', width: '100%' }}>
        <div className="text-sm font-medium">{title || 'Jan'}</div>
        <div className="text-sm text-muted-foreground">{body || 'Your cart is still waiting. Use code SAVE-8K4P9M.'}</div>
      </div>
    </div>);
}
export function NotifyStaffPushInspector({ values, onChange }: {
    values: Values;
    onChange: (next: Values) => void;
}) {
    const t = useT();
    const title = typeof values.title === 'string' ? values.title : '';
    const body = typeof values.body === 'string' ? values.body : '';
    const [alert, setAlert] = React.useState<string | null>(null);
    return (<div className="space-y-3">
      <Alert><AlertDescription>{t('marketing_automation.journey.steps.notifyStaffPush.staffOnly', 'Internal alert for sales staff. Never sent to customers.')}</AlertDescription></Alert>
      <SegmentedControl value={typeof values.recipient === 'string' ? values.recipient : NOTIFY_STAFF_PUSH_DEFAULTS.recipient} onValueChange={(recipient) => onChange({ ...values, recipient })}>
        <SegmentedControlItem value="crm_owner">{t('marketing_automation.journey.steps.notifyStaffPush.owner', 'CRM owner')}</SegmentedControlItem>
        <SegmentedControlItem value="user">{t('marketing_automation.journey.steps.notifyStaffPush.user', 'Specific user')}</SegmentedControlItem>
        <SegmentedControlItem value="role">{t('marketing_automation.journey.steps.notifyStaffPush.role', 'Role')}</SegmentedControlItem>
      </SegmentedControl>
      <Input value={title} maxLength={65} onChange={(event) => onChange({ ...values, title: event.target.value })}/>
      <div className="text-xs text-muted-foreground">{title.length} / 65</div>
      <Textarea value={body} maxLength={160} onChange={(event) => onChange({ ...values, body: event.target.value })}/>
      <div className="text-xs text-muted-foreground">{body.length} / 160</div>
      <DurationInput aria-label={t('marketing_automation.journey.steps.notifyStaffPush.throttle', 'Throttle window')} value="4h" onChange={(next) => {
            const match = /^(\d+)(m|h|d)$/.exec(next.trim());
            if (!match)
                return;
            const minutes = match[2] === 'd' ? Number(match[1]) * 1440 : match[2] === 'h' ? Number(match[1]) * 60 : Number(match[1]);
            onChange({ ...values, throttleMinutes: minutes, throttleCount: values.throttleCount ?? 1 });
        }}/>
      <div className="rounded-xl border border-border bg-muted p-3 text-sm">
        <div className="text-xs text-muted-foreground">Open Mercato · now</div>
        <div className="font-medium">{substitutePreviewSamples(title) || 'Abandoned B2B cart'}</div>
        <div>{substitutePreviewSamples(body) || 'Anna left a cart worth 14 200 PLN.'}</div>
      </div>
      {alert ? <Alert><AlertDescription>{alert}</AlertDescription></Alert> : null}
      <Button type="button" variant="outline" onClick={() => {
            void apiCall('/api/marketing_automation/push/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, body }) }).then((result) => {
                setAlert(result.ok ? t('marketing_automation.journey.steps.notifyStaffPush.testSent', 'Test sent to your phone') : t('marketing_automation.journey.steps.notifyStaffPush.noDevice', 'No registered device. Configure the mobile app first.'));
            });
        }}>{t('marketing_automation.journey.steps.notifyStaffPush.testButton', 'Send test to my phone')}</Button>
    </div>);
}
