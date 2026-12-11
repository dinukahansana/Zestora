import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, RequestError, send } from '../commerce/api';
import { longStorefrontFields, shortStorefrontFields, type StorefrontContent } from '../content/shopSettings';
import { Field, LocalFields, Panel, Save, localOf, valueOf } from './Fields';

interface SavedContent { version: number; content: StorefrontContent | null }

function StorefrontForm({ version, content, saved, onSave }: SavedContent & { saved: boolean; onSave: (result: SavedContent) => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [gallery, setGallery] = useState(() => (content?.gallery ?? []).map((item, index) => ({ id: String(index), item })));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const fields = [...shortStorefrontFields, ...longStorefrontFields];
    const text = Object.fromEntries(fields.map(key => [key, localOf(values, key)]));
    setPending(true);
    setError(undefined);
    try {
      const result = await send<SavedContent>('/admin/storefront', { version, content: {
        text, heroImage: valueOf(values, 'heroImage'), heroAlt: localOf(values, 'heroAlt'),
        aboutImage: valueOf(values, 'aboutImage'), aboutAlt: localOf(values, 'aboutAlt'),
        gallery: gallery.map(({ id }) => ({ image: valueOf(values, 'image-' + id), alt: localOf(values, 'alt-' + id) })),
      } }, 'PUT');
      onSave(result);
      await queryClient.invalidateQueries({ queryKey: ['shop-presentation'] });
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  return <form className="grid max-w-4xl gap-5" onSubmit={save}>
    <p className="text-sm text-muted">{t('storefront.editHint')}</p>
    <fieldset disabled={pending} className="grid gap-4">
      {shortStorefrontFields.map(key => <LocalFields key={key} label={t(`storefront.${key}`)} name={key} value={content?.text[key]} optional />)}
      {longStorefrontFields.map(key => <LocalFields key={key} label={t(`storefront.${key}`)} name={key} value={content?.text[key]} multiline optional />)}
      {(['hero', 'about'] as const).map(section => <div className="grid gap-3" key={section}>
        <Field label={t(`storefront.${section}Image`)} name={`${section}Image`} value={content?.[`${section}Image`]} optional />
        <LocalFields label={t(`storefront.${section}Alt`)} name={`${section}Alt`} value={content?.[`${section}Alt`]} optional />
      </div>)}
      <section aria-labelledby="storefront-gallery" className="grid gap-3">
        <h3 id="storefront-gallery" className="font-bold">{t('storefront.gallery')}</h3>
        {gallery.map(({ id, item }, index) => <fieldset className="grid gap-3 rounded-xl border border-line p-3" key={id}>
          <legend className="px-1 text-sm font-bold">{t('storefront.photo', { number: index + 1 })}</legend>
          <Field label={t('storefront.imageLocation')} name={'image-' + id} value={item?.image} />
          <LocalFields label={t('storefront.imageDescription')} name={'alt-' + id} value={item?.alt} />
          <button className="button button-outline w-fit" type="button" onClick={() => setGallery(items => items.filter(entry => entry.id !== id))}>{t('storefront.removePhoto', { number: index + 1 })}</button>
        </fieldset>)}
        <button type="button" className="button button-outline w-fit" disabled={gallery.length >= 8} onClick={() => setGallery(items => [...items, { id: crypto.randomUUID(), item: { image: '', alt: { en: '', si: '' } } }])}>{t('storefront.addPhoto')}</button>
      </section>
    </fieldset>
    <Save pending={pending} saved={saved && !error} error={error} />
  </form>;
}

export function StorefrontAdmin() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [savedVersion, setSavedVersion] = useState<number>();
  const query = useQuery({ queryKey: ['admin', 'storefront'], queryFn: () => api<SavedContent>('/admin/storefront'), refetchOnWindowFocus: false });
  return <Panel title={t('admin.storefront')}>
    <RequestError error={query.error} />
    {query.isPending && <p role="status">{t('common.loading')}</p>}
    {query.data && <StorefrontForm key={query.data.version} {...query.data} saved={savedVersion === query.data.version} onSave={result => {
      setSavedVersion(result.version);
      queryClient.setQueryData(['admin', 'storefront'], result);
    }} />}
  </Panel>;
}
