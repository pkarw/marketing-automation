'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { ConditionBuilder } from "@open-mercato/core/modules/business_rules/components/ConditionBuilder";
import { AudienceBuilder } from "./AudienceBuilder.js";
import { tourAnchorProps } from "@open-mercato/shared/lib/guided-tours/anchor";
/**
 * The guided audience editor, with the raw builder behind a toggle and a live count.
 *
 * Segments and score rules used to hand the author a path and a JSON box. They now use the same
 * control a campaign audience does. The stored expression does not change.
 */
export function AudienceEditor({ value, onChange, excludeScore = false, }) {
    const t = useT();
    const [advanced, setAdvanced] = React.useState(false);
    const [palette, setPalette] = React.useState(null);
    const [estimate, setEstimate] = React.useState(null);
    React.useEffect(() => {
        let cancelled = false;
        void apiCall('/api/marketing_automation/palette').then((response) => {
            if (!cancelled && response.ok && response.result)
                setPalette(response.result);
        });
        return () => { cancelled = true; };
    }, []);
    React.useEffect(() => {
        const handle = window.setTimeout(() => {
            void apiCall('/api/marketing_automation/audience-estimate', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ audience: value }),
            }).then((response) => {
                if (response.ok && response.result)
                    setEstimate(response.result);
            });
        }, 400);
        return () => window.clearTimeout(handle);
    }, [value]);
    const fields = (palette?.audienceFields ?? []).filter((field) => (excludeScore ? !field.path.startsWith('score.') && field.path !== 'segments' : true));
    const percent = estimate && estimate.total && estimate.total > 0
        ? `${((estimate.count / estimate.total) * 100).toFixed(1)}%`
        : null;
    return (_jsxs("div", { className: "space-y-3", ...tourAnchorProps('marketing_automation.segments.rule-builder'), children: [_jsx("div", { className: "flex justify-end", children: _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => setAdvanced((current) => !current), children: advanced
                        ? t('marketing_automation.audience.guided', 'Guided editor')
                        : t('marketing_automation.audience.advanced', 'Advanced editor') }) }), advanced ? (_jsx(ConditionBuilder, { value: value, onChangeAction: (next) => onChange(next) })) : (_jsx(AudienceBuilder, { value: value, onChange: onChange, fields: fields, options: palette?.audienceOptions ?? {} })), _jsxs("div", { className: "rounded-md border border-border bg-muted/40 p-3 text-sm", ...tourAnchorProps('marketing_automation.segments.live-preview'), children: [_jsx("div", { ...tourAnchorProps('marketing_automation.segments.consent-guard'), className: "mb-1 text-xs text-muted-foreground", children: t('marketing_automation.tours.segments.consent.title', 'Automatic PKE and GDPR consent filter') }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.audience.preview', 'Audience preview') }), _jsx("div", { className: "text-foreground", children: estimate
                            ? `${estimate.qualifier === 'atMost' ? t('marketing_automation.audience.atMost', 'At most') : ''} ${estimate.count}${percent ? ` · ${percent}` : ''}`
                            : t('marketing_automation.audience.counting', 'Counting…') }), estimate?.sample && estimate.sample.length > 0 ? (_jsx("div", { className: "mt-1 text-xs text-muted-foreground", children: estimate.sample.map((person) => person.displayName || person.email || person.id).join(' · ') })) : null] })] }));
}
