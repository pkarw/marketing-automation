'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
type FormView = {
    title: string;
    description: string | null;
    consentText: string | null;
    thankYouMessage: string | null;
};
export default function LandingPage({ params }: {
    params: {
        orgSlug: string;
        slug: string;
    };
}) {
    const t = useT();
    const [form, setForm] = React.useState<FormView | null>(null);
    const [email, setEmail] = React.useState('');
    const [website, setWebsite] = React.useState('');
    const [done, setDone] = React.useState(false);
    React.useEffect(() => {
        void apiCall<FormView>(`/api/marketing_automation/public/forms/${params.slug}/submit?org=${encodeURIComponent(params.orgSlug)}`)
            .then((result) => { if (result.ok && result.result)
            setForm(result.result); });
    }, [params.orgSlug, params.slug]);
    if (done)
        return <p className="p-8">{form?.thankYouMessage || t('marketing_automation.forms.thanks', 'Check your inbox to confirm.')}</p>;
    if (!form)
        return <p className="p-8">{t('marketing_automation.forms.loading', 'Loading the form…')}</p>;
    return (<form className="mx-auto max-w-md space-y-3 p-8" onSubmit={(event) => {
            event.preventDefault();
            void apiCall(`/api/marketing_automation/public/forms/${params.slug}/submit?org=${encodeURIComponent(params.orgSlug)}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ email, website }),
            }).then(() => setDone(true));
        }}>
      <h1 className="text-xl font-semibold">{form.title}</h1>
      {form.description ? <p>{form.description}</p> : null}
      <Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t('marketing_automation.forms.field.email', 'Email')}/>
      <input className="hidden" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} aria-hidden="true"/>
      {form.consentText ? <p className="text-sm text-muted-foreground">{form.consentText}</p> : null}
      <Button type="submit">{t('marketing_automation.forms.submit', 'Submit')}</Button>
    </form>);
}
