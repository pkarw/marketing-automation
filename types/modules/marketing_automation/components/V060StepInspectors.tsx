'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { CounterInput } from "@open-mercato/ui/primitives/counter-input";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { ComboboxInput } from "@open-mercato/ui/backend/inputs/ComboboxInput";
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
    const prefix = typeof values.prefix === 'string' ? values.prefix : ISSUE_PROMOTION_CODE_DEFAULTS.prefix;
    const randomLength = typeof values.randomLength === 'number' ? values.randomLength : ISSUE_PROMOTION_CODE_DEFAULTS.randomLength;
    const expires = typeof values.expiresInMinutes === 'number' ? values.expiresInMinutes : ISSUE_PROMOTION_CODE_DEFAULTS.expiresInMinutes;
    return (<div className="space-y-3">
      <Label>{t('marketing_automation.journey.steps.issuePromotionCode.promotionLabel', 'Source promotion')}</Label>
      <ComboboxInput value={typeof values.promotionId === 'string' ? values.promotionId : ''} onChange={(promotionId) => onChange({ ...values, promotionId })} placeholder={t('marketing_automation.journey.steps.issuePromotionCode.searchPlaceholder', 'Search promotions by name')} loadSuggestions={async (query) => {
            const result = await apiCall<{
                items?: Array<{
                    id: string;
                    name: string;
                }>;
            }>(`/api/marketing_automation/promotions?search=${encodeURIComponent(query ?? '')}`);
            return (result.result?.items ?? []).map((item) => ({ value: item.id, label: item.name }));
        }}/>
      <Label>{t('marketing_automation.journey.steps.issuePromotionCode.prefix', 'Code prefix')}</Label>
      <Input value={prefix} placeholder="SAVE" onChange={(event) => onChange({ ...values, prefix: event.target.value.toUpperCase() })}/>
      <Label>{t('marketing_automation.journey.steps.issuePromotionCode.length', 'Random length')}</Label>
      <Select value={String(randomLength)} onValueChange={(value) => onChange({ ...values, randomLength: Number(value) })}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="5">5</SelectItem>
          <SelectItem value="6">6</SelectItem>
          <SelectItem value="8">8</SelectItem>
        </SelectContent>
      </Select>
      <Label>{t('marketing_automation.journey.steps.issuePromotionCode.expiry', 'Code validity')}</Label>
      <DurationInput aria-label={t('marketing_automation.journey.steps.issuePromotionCode.expiry', 'Code validity')} value={`${Math.max(1, Math.round(expires / 60))}h`} onChange={(next) => {
            const match = /^(\d+)(m|h|d)$/.exec(next.trim());
            if (!match)
                return;
            const minutes = match[2] === 'd' ? Number(match[1]) * 1440 : match[2] === 'h' ? Number(match[1]) * 60 : Number(match[1]);
            onChange({ ...values, expiresInMinutes: minutes });
        }}/>
      <Label>{t('marketing_automation.journey.steps.issuePromotionCode.maxUses', 'Uses per customer')}</Label>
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
    const variant = typeof values.variant === 'string' ? values.variant : SEND_PORTAL_MESSAGE_DEFAULTS.variant;
    const expires = typeof values.expiresInMinutes === 'number' ? values.expiresInMinutes : SEND_PORTAL_MESSAGE_DEFAULTS.expiresInMinutes;
    return (<div className="space-y-3">
      <Label>{t('marketing_automation.journey.steps.sendPortalMessage.placement', 'Placement')}</Label>
      <SegmentedControl value={typeof values.placement === 'string' ? values.placement : SEND_PORTAL_MESSAGE_DEFAULTS.placement} onValueChange={(placement) => onChange({ ...values, placement })}>
        <SegmentedControlItem value="home">{t('marketing_automation.journey.steps.sendPortalMessage.home', 'Home')}</SegmentedControlItem>
        <SegmentedControlItem value="dashboard">{t('marketing_automation.journey.steps.sendPortalMessage.dashboard', 'Dashboard')}</SegmentedControlItem>
        <SegmentedControlItem value="both">{t('marketing_automation.journey.steps.sendPortalMessage.both', 'Both')}</SegmentedControlItem>
      </SegmentedControl>
      <Label>{t('marketing_automation.journey.steps.sendPortalMessage.variant', 'Variant')}</Label>
      <SegmentedControl value={variant === 'info' ? 'info' : variant === 'banner' ? 'banner' : 'card'} onValueChange={(next) => onChange({ ...values, variant: next, isServiceNotice: next === 'info' })}>
        <SegmentedControlItem value="card">{t('marketing_automation.journey.steps.sendPortalMessage.promo', 'Promo')}</SegmentedControlItem>
        <SegmentedControlItem value="info">{t('marketing_automation.journey.steps.sendPortalMessage.info', 'Info')}</SegmentedControlItem>
        <SegmentedControlItem value="banner">{t('marketing_automation.journey.steps.sendPortalMessage.urgent', 'Urgent')}</SegmentedControlItem>
      </SegmentedControl>
      <Label>{t('marketing_automation.journey.steps.sendPortalMessage.priority', 'Priority')}</Label>
      <SegmentedControl value={typeof values.priority === 'string' ? values.priority : SEND_PORTAL_MESSAGE_DEFAULTS.priority} onValueChange={(priority) => onChange({ ...values, priority })}>
        <SegmentedControlItem value="low">{t('marketing_automation.journey.steps.sendPortalMessage.low', 'Low')}</SegmentedControlItem>
        <SegmentedControlItem value="normal">{t('marketing_automation.journey.steps.sendPortalMessage.normal', 'Normal')}</SegmentedControlItem>
        <SegmentedControlItem value="high">{t('marketing_automation.journey.steps.sendPortalMessage.high', 'High')}</SegmentedControlItem>
      </SegmentedControl>
      <Label>{t('marketing_automation.journey.steps.sendPortalMessage.titleField', 'Headline')}</Label>
      <Input value={typeof values.title === 'string' ? values.title : ''} placeholder={t('marketing_automation.journey.steps.sendPortalMessage.titlePlaceholder', 'Finish your order, Jan')} onChange={(event) => onChange({ ...values, title: event.target.value })}/>
      <Label>{t('marketing_automation.journey.steps.sendPortalMessage.body', 'Message')}</Label>
      <Textarea value={typeof values.body === 'string' ? values.body : ''} maxLength={240} placeholder={t('marketing_automation.journey.steps.sendPortalMessage.bodyPlaceholder', 'Your cart is still waiting.')} onChange={(event) => onChange({ ...values, body: event.target.value })}/>
      <SwitchField checked={values.couponFromStep !== false} onCheckedChange={(checked) => onChange({ ...values, couponFromStep: checked === true })} label={t('marketing_automation.journey.steps.sendPortalMessage.attachCoupon', 'Attach the 1:1 coupon from this journey')}/>
      <Label>{t('marketing_automation.journey.steps.sendPortalMessage.ctaLabel', 'CTA label')}</Label>
      <Input value={typeof values.ctaLabel === 'string' ? values.ctaLabel : ''} placeholder={t('marketing_automation.journey.steps.sendPortalMessage.ctaPlaceholder', 'Return to cart')} onChange={(event) => onChange({ ...values, ctaLabel: event.target.value })}/>
      <Label>{t('marketing_automation.journey.steps.sendPortalMessage.ctaUrl', 'CTA URL')}</Label>
      <Input value={typeof values.ctaUrl === 'string' ? values.ctaUrl : ''} placeholder="/portal/cart" onChange={(event) => onChange({ ...values, ctaUrl: event.target.value })}/>
      <Label>{t('marketing_automation.journey.steps.sendPortalMessage.ttl', 'Show for')}</Label>
      <DurationInput aria-label={t('marketing_automation.journey.steps.sendPortalMessage.ttl', 'Show for')} value={`${Math.max(1, Math.round(expires / 1440))}d`} onChange={(next) => {
            const match = /^(\d+)(m|h|d)$/.exec(next.trim());
            if (!match)
                return;
            const minutes = match[2] === 'd' ? Number(match[1]) * 1440 : match[2] === 'h' ? Number(match[1]) * 60 : Number(match[1]);
            onChange({ ...values, expiresInMinutes: minutes });
        }}/>
      <p className="text-xs text-muted-foreground">{t('marketing_automation.journey.steps.sendPortalMessage.noAccount', 'Contacts without a portal account are skipped.')}</p>
      <SegmentedControl value={frame} onValueChange={(value) => setFrame(value as 'desktop' | 'mobile')}>
        <SegmentedControlItem value="desktop">{t('marketing_automation.journey.steps.sendPortalMessage.desktop', 'Desktop')}</SegmentedControlItem>
        <SegmentedControlItem value="mobile">{t('marketing_automation.journey.steps.sendPortalMessage.mobile', 'Mobile')}</SegmentedControlItem>
      </SegmentedControl>
      <div className="rounded-md border border-border p-3" style={{ maxWidth: frame === 'mobile' ? 375 : '100%', width: '100%' }}>
        <div className="text-xs text-muted-foreground">{variant} · {typeof values.priority === 'string' ? values.priority : 'normal'}</div>
        <div className="text-sm font-medium">{title || 'Jan'}</div>
        <div className="text-sm text-muted-foreground">{body || 'Your cart is still waiting. Use code SAVE-8K4P9M.'}</div>
        {values.couponFromStep !== false ? <div className="mt-2 text-sm">SAVE-8K4P9M</div> : null}
        {typeof values.ctaLabel === 'string' && values.ctaLabel ? <div className="mt-2 text-sm underline">{values.ctaLabel}</div> : null}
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
    const recipient = typeof values.recipient === 'string' ? values.recipient : NOTIFY_STAFF_PUSH_DEFAULTS.recipient;
    const [alert, setAlert] = React.useState<string | null>(null);
    return (<div className="space-y-3">
      <Alert><AlertDescription>{t('marketing_automation.journey.steps.notifyStaffPush.staffOnly', 'Internal alert for sales staff. Never sent to customers.')}</AlertDescription></Alert>
      <Label>{t('marketing_automation.journey.steps.notifyStaffPush.recipient', 'Recipient')}</Label>
      <SegmentedControl value={recipient} onValueChange={(next) => onChange({ ...values, recipient: next })}>
        <SegmentedControlItem value="crm_owner">{t('marketing_automation.journey.steps.notifyStaffPush.owner', 'CRM owner')}</SegmentedControlItem>
        <SegmentedControlItem value="user">{t('marketing_automation.journey.steps.notifyStaffPush.user', 'Specific user')}</SegmentedControlItem>
        <SegmentedControlItem value="role">{t('marketing_automation.journey.steps.notifyStaffPush.role', 'Role')}</SegmentedControlItem>
      </SegmentedControl>
      {recipient === 'user' ? (<>
          <Label>{t('marketing_automation.journey.steps.notifyStaffPush.user', 'Specific user')}</Label>
          <ComboboxInput value={typeof values.userId === 'string' ? values.userId : ''} onChange={(userId) => onChange({ ...values, userId })} placeholder={t('marketing_automation.journey.steps.notifyStaffPush.searchUser', 'Search staff')} loadSuggestions={async (query) => {
                const result = await apiCall<{
                    items?: Array<{
                        userId?: string;
                        displayName?: string;
                    }>;
                }>('/api/staff/team-members/assignable?pageSize=100');
                const needle = (query ?? '').toLowerCase();
                return (result.result?.items ?? [])
                    .filter((item) => item.userId && (!needle || (item.displayName ?? '').toLowerCase().includes(needle)))
                    .map((item) => ({ value: item.userId as string, label: item.displayName ?? item.userId as string }));
            }}/>
        </>) : null}
      {recipient === 'role' ? (<>
          <Label>{t('marketing_automation.journey.steps.notifyStaffPush.role', 'Role')}</Label>
          <ComboboxInput value={typeof values.roleId === 'string' ? values.roleId : ''} onChange={(roleId) => onChange({ ...values, roleId })} placeholder={t('marketing_automation.journey.steps.notifyStaffPush.searchRole', 'Search roles')} loadSuggestions={async (query) => {
                const result = await apiCall<{
                    items?: Array<{
                        id?: string;
                        name?: string;
                    }>;
                }>('/api/auth/roles?pageSize=100');
                const needle = (query ?? '').toLowerCase();
                return (result.result?.items ?? [])
                    .filter((item) => item.id && (!needle || (item.name ?? '').toLowerCase().includes(needle)))
                    .map((item) => ({ value: item.id as string, label: item.name ?? item.id as string }));
            }}/>
        </>) : null}
      {recipient === 'crm_owner' ? (<>
          <Label>{t('marketing_automation.journey.steps.notifyStaffPush.fallback', 'Fallback user or role')}</Label>
          <ComboboxInput value={typeof values.fallbackUserId === 'string' ? values.fallbackUserId : ''} onChange={(fallbackUserId) => onChange({ ...values, fallbackUserId })} placeholder={t('marketing_automation.journey.steps.notifyStaffPush.searchUser', 'Search staff')} loadSuggestions={async (query) => {
                const result = await apiCall<{
                    items?: Array<{
                        userId?: string;
                        displayName?: string;
                    }>;
                }>('/api/staff/team-members/assignable?pageSize=100');
                const needle = (query ?? '').toLowerCase();
                return (result.result?.items ?? [])
                    .filter((item) => item.userId && (!needle || (item.displayName ?? '').toLowerCase().includes(needle)))
                    .map((item) => ({ value: item.userId as string, label: item.displayName ?? item.userId as string }));
            }}/>
        </>) : null}
      <Label>{t('marketing_automation.journey.steps.notifyStaffPush.titleField', 'Notification title')}</Label>
      <Input value={title} maxLength={65} placeholder={t('marketing_automation.journey.steps.notifyStaffPush.titlePlaceholder', 'Abandoned B2B cart')} onChange={(event) => onChange({ ...values, title: event.target.value })}/>
      <div className="text-xs text-muted-foreground">{title.length} / 65</div>
      <Label>{t('marketing_automation.journey.steps.notifyStaffPush.body', 'Notification body')}</Label>
      <Textarea value={body} maxLength={160} placeholder={t('marketing_automation.journey.steps.notifyStaffPush.bodyPlaceholder', 'Open the customer card in Open Mercato.')} onChange={(event) => onChange({ ...values, body: event.target.value })}/>
      <div className="text-xs text-muted-foreground">{body.length} / 160</div>
      <Label>{t('marketing_automation.journey.steps.notifyStaffPush.throttle', 'Throttle window')}</Label>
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
