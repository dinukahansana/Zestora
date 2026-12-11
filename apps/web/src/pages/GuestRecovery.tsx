import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { PageHeading } from '../components/Storefront';
import { RequestError, send } from '../commerce/api';
import { languageOf } from '../i18n';

interface RecoveredKey { reference: string; key: string }

export default function GuestRecoveryPage() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [parameters] = useSearchParams();
  const proof = new URLSearchParams(location.hash.slice(1));
  const reference = proof.get('reference') ?? parameters.get('reference') ?? '';
  const token = proof.get('token');
  const [recovered, setRecovered] = useState<RecoveredKey>();
  const [requested, setRequested] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();

  async function requestLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(undefined);
    setRequested(false);
    setPending(true);
    try {
      await send('/orders/recovery/request', { reference: data.get('reference'), email: data.get('email'), language: languageOf(i18n.resolvedLanguage) });
      setRequested(true);
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  async function redeem() {
    setError(undefined);
    setPending(true);
    try {
      const result = await send<RecoveredKey>('/orders/recovery/redeem', { reference, token });
      setRecovered(result);
      void navigate('/track/recover', { replace: true });
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  return <>
    <PageHeading title={t('recovery.title')} />
    <div className="container-wide max-w-3xl py-8">
      <div className="grid gap-4 rounded-2xl border border-line bg-paper p-5 sm:p-7">
        <RequestError error={error} />
        {recovered ? <>
          <p role="status">{t('recovery.replaced')}</p>
          <label className="grid gap-1 text-sm font-bold">{t('commerce.trackingKey')}
            <input className="field font-mono" readOnly value={recovered.key} onFocus={event => event.currentTarget.select()} />
          </label>
          <Link className="button button-primary w-fit" to={`/track?reference=${encodeURIComponent(recovered.reference)}`} state={{ recoveredKey: recovered.key }}>{t('commerce.track')}</Link>
        </> : token ? <>
          <p>{t('recovery.redeemHint')}</p>
          <button type="button" className="button button-primary w-fit" disabled={pending} onClick={() => void redeem()}>{t(pending ? 'common.loading' : 'recovery.redeem')}</button>
          <Link className="w-fit underline" to={`/track/recover?reference=${encodeURIComponent(reference)}`} onClick={() => setError(undefined)}>{t('recovery.requestAnother')}</Link>
        </> : <>
          <p>{t('recovery.requestHint')}</p>
          <form className="grid gap-3" onSubmit={requestLink}>
            <label className="grid gap-1 text-sm font-bold">{t('commerce.reference')}
              <input className="field" name="reference" defaultValue={reference} maxLength={22} required />
            </label>
            <label className="grid gap-1 text-sm font-bold">{t('contact.email')}
              <input className="field" name="email" type="email" autoComplete="email" maxLength={254} required />
            </label>
            <button className="button button-primary w-fit" disabled={pending} type="submit">{t(pending ? 'common.loading' : 'recovery.send')}</button>
          </form>
          {requested && <p role="status">{t('recovery.sent')}</p>}
          <Link className="w-fit underline" to="/contact">{t('nav.contact')}</Link>
        </>}
      </div>
    </div>
  </>;
}
