"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Label } from "@open-mercato/ui/primitives/label";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { deferControlSave } from "../../../../lib/defer-control-save.js";
const PREFERENCES_PATH = '/api/marketing_automation/portal/preferences';
const NOT_LINKED_CODE = 'marketing_automation.errors.portalNotLinked';
/**
 * The recipient's own preference centre.
 *
 * Deliberately offers the middle ground: "fewer" and "not for a while" beside "stop". Somebody who only wanted
 * less mail has otherwise had one button available to them, and it says unsubscribe.
 */
export default function MarketingPreferencesPage() {
    const t = useT();
    const [answer, setAnswer] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    /**
     * Told apart from a generic failure on purpose.
     *
     * An account the portal cannot tie to one person gets 403 here, because consent belongs to a person
     * and answering for the company would speak for everybody at it. That is a permanent state, not a
     * hiccup, so offering "try again" on the one page somebody visits to stop the mail would be the worst
     * answer available: they would leave believing they had failed to act.
     */
    const [notLinked, setNotLinked] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    const [saved, setSaved] = React.useState(false);
    const [conflictError, setConflictError] = React.useState(null);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        setNotLinked(false);
        try {
            const result = await apiCall(PREFERENCES_PATH);
            if (result.ok && result.result)
                setAnswer(result.result);
            else if (result.status === 403 && result.result?.code === NOT_LINKED_CODE)
                setNotLinked(true);
            else
                setLoadFailed(true);
        }
        catch {
            setLoadFailed(true);
        }
        finally {
            setLoading(false);
        }
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const save = async (patch) => {
        if (saving)
            return;
        setSaving(true);
        setSaved(false);
        setConflictError(null);
        try {
            const response = await apiCallOrThrow(PREFERENCES_PATH, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(patch),
            });
            if (response.result)
                setAnswer({ ...answer, ...response.result });
            setSaved(true);
        }
        catch (error) {
            const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
            if (status === 409) {
                setConflictError(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'));
            }
            else {
                setLoadFailed(true);
            }
        }
        finally {
            setSaving(false);
        }
    };
    if (loading)
        return _jsx("div", { className: "p-4", children: _jsx(Spinner, {}) });
    /**
     * No controls at all in this state, and this is the point of telling it apart.
     *
     * Every control below would 403, while the status badge would read "Subscribed" from an answer that
     * was never loaded — a page promising somebody they can opt out, and silently refusing to let them.
     */
    if (notLinked) {
        return (_jsxs("div", { className: "mx-auto max-w-xl space-y-6 p-4", children: [_jsx("h1", { className: "text-lg font-medium", children: t('marketing_automation.portal.title', 'Email preferences') }), _jsx(ErrorMessage, { label: t('marketing_automation.errors.portalNotLinked', 'This account is not linked to a person record, so there are no marketing preferences to show.') })] }));
    }
    const unsubscribed = answer?.consent === 'unsubscribed';
    const maxPerWeek = answer?.preference?.maxPerWeek ?? null;
    const pausedUntil = answer?.preference?.pausedUntil ?? null;
    const maxAllowed = answer?.limits?.maxPerWeek ?? 14;
    return (_jsxs("div", { className: "mx-auto max-w-xl space-y-6 p-4", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-lg font-medium", children: t('marketing_automation.portal.title', 'Email preferences') }), _jsx("p", { className: "mt-1 text-sm text-muted-foreground", children: t('marketing_automation.portal.intro', 'Choose how often you hear from us. You can pause for a while instead of unsubscribing.') })] }), loadFailed ? _jsx(ErrorMessage, { label: t('marketing_automation.portal.failed', 'Something went wrong. Please try again.') }) : null, conflictError ? _jsx(ErrorMessage, { label: conflictError }) : null, _jsxs("div", { className: "space-y-2", children: [_jsx(Label, { children: t('marketing_automation.portal.status', 'Marketing emails') }), _jsxs("div", { className: "flex items-center gap-2", children: [_jsx(StatusBadge, { variant: unsubscribed ? 'error' : 'success', children: unsubscribed
                                    ? t('marketing_automation.portal.unsubscribed', 'Unsubscribed')
                                    : t('marketing_automation.portal.subscribed', 'Subscribed') }), _jsx(Button, { variant: "outline", disabled: saving, onClick: () => { deferControlSave(() => { void save({ subscribed: unsubscribed }); }); }, children: unsubscribed
                                    ? t('marketing_automation.portal.resubscribe', 'Start receiving them again')
                                    : t('marketing_automation.portal.unsubscribe', 'Unsubscribe') })] })] }), _jsxs("div", { className: "space-y-2", children: [_jsx(Label, { htmlFor: "max-per-week", children: t('marketing_automation.portal.frequency', 'How often at most') }), _jsxs(Select, { value: maxPerWeek === null ? 'any' : String(maxPerWeek), onValueChange: (value) => {
                            const maxPerWeek = value === 'any' ? null : Number.parseInt(value, 10);
                            deferControlSave(() => { void save({ maxPerWeek }); });
                        }, children: [_jsx(SelectTrigger, { id: "max-per-week", className: "w-full", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "any", children: t('marketing_automation.portal.frequencyAny', 'No limit from me') }), [1, 2, 3, 5].filter((value) => value <= maxAllowed).map((value) => (_jsx(SelectItem, { value: String(value), children: t('marketing_automation.portal.frequencyN', 'At most {count} a week').replace('{count}', String(value)) }, value)))] })] })] }), _jsxs("div", { className: "space-y-2", children: [_jsx(Label, { htmlFor: "preferred-locale", children: t('marketing_automation.portal.language', 'Language') }), _jsxs(Select, { value: answer?.preference?.locale ?? 'unset', onValueChange: (value) => {
                            const locale = value === 'unset' ? null : value;
                            deferControlSave(() => { void save({ locale }); });
                        }, children: [_jsx(SelectTrigger, { id: "preferred-locale", className: "w-full", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "unset", children: t('marketing_automation.portal.languageUnset', 'No preference') }), _jsx(SelectItem, { value: "en", children: "English" }), _jsx(SelectItem, { value: "pl", children: "Polski" }), _jsx(SelectItem, { value: "es", children: "Espa\u00F1ol" }), _jsx(SelectItem, { value: "de", children: "Deutsch" }), _jsx(SelectItem, { value: "ko", children: "\uD55C\uAD6D\uC5B4" })] })] })] }), _jsxs("div", { className: "space-y-2", children: [_jsx(Label, { children: t('marketing_automation.portal.pause', 'Take a break') }), pausedUntil ? (_jsxs("div", { className: "space-y-2", children: [_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.portal.pausedUntil', 'Paused until {date}')
                                    .replace('{date}', formatDateTime(pausedUntil) ?? pausedUntil) }), _jsx(Button, { variant: "outline", disabled: saving, onClick: () => { deferControlSave(() => { void save({ pauseDays: null }); }); }, children: t('marketing_automation.portal.resume', 'Resume now') })] })) : (_jsx("div", { className: "flex flex-wrap gap-2", children: [30, 90, 180].map((days) => (_jsx(Button, { variant: "outline", disabled: saving, onClick: () => { deferControlSave(() => { void save({ pauseDays: days }); }); }, children: t('marketing_automation.portal.pauseDays', 'Pause {days} days').replace('{days}', String(days)) }, days))) }))] }), saving ? _jsx(Spinner, {}) : null, saved && !saving ? (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.portal.saved', 'Saved. Thank you.') })) : null] }));
}
