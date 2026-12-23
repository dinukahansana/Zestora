import { ArrowLeft, ArrowRight, Rotate3D, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { languageOf } from '../i18n';
import type { Product } from '../content/catalogue';
import type { mountCup } from './cupScene';

export const flavors = new Map([
  ['golden-mango', '#ff9906'], ['berry-bliss', '#e33661'], ['green-glow', '#98bf16'],
  ['cocoa-cloud', '#85452d'], ['passion-cooler', '#ffac21'],
]);

export function Cup({ product, progress }: { product: Product; progress?: number }) {
  const { t, i18n } = useTranslation();
  const story = progress !== undefined;
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof mountCup> | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'photo'>('loading');
  const unlocked = status === 'ready' && (!story || progress === 1);
  const drag = useRef<{ pointer: number; x: number } | null>(null);
  const name = product.name[languageOf(i18n.resolvedLanguage)];

  useEffect(() => {
    const target = canvas.current!;
    let alive = true;
    const fallback = () => { if (alive) setStatus('photo'); };
    target.addEventListener('webglcontextlost', fallback);
    import('./cupScene').then(({ mountCup }) => {
      if (!alive) return;
      if (!target.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })) return fallback();
      scene.current = mountCup(target, product.slug, flavors.get(product.slug)!, fallback);
      setStatus('ready');
    }).catch(fallback);
    return () => {
      alive = false;
      target.removeEventListener('webglcontextlost', fallback);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [product.slug]);

  useEffect(() => {
    if (progress !== 1) drag.current = null;
    if (progress !== undefined && status === 'ready') scene.current?.pour(progress);
  }, [progress, status]);

  return <div className="cup-view" data-interactive={unlocked}>
    {(status === 'photo' || (!story && status === 'loading')) && <img src={product.image} alt={name} className="cup-placeholder" />}
    <canvas ref={canvas} aria-label={name} hidden={status === 'photo'} tabIndex={unlocked ? 0 : -1}
      onKeyDown={event => {
        if (!unlocked || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        scene.current?.rotate(event.key === 'ArrowLeft' ? -.4 : .4);
      }}
      onPointerDown={event => {
        if (!unlocked || !event.isPrimary || event.button !== 0) return;
        drag.current = { pointer: event.pointerId, x: event.clientX };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onPointerMove={event => {
        if (!unlocked || drag.current?.pointer !== event.pointerId) return;
        scene.current?.rotate((event.clientX - drag.current.x) * .018);
        drag.current.x = event.clientX;
      }} />
    {(!story || progress === 1) && <div className="spin-actions">
      {status === 'ready' ? <>
        <button onClick={() => scene.current?.rotate(-.55)} aria-label={t('scene.left')}><ArrowLeft /></button>
        <span>360° · {t('scene.drag')}</span>
        <button onClick={() => scene.current?.rotate(.55)} aria-label={t('scene.right')}><ArrowRight /></button>
      </> : t(status === 'loading' ? 'common.loading' : 'scene.photo')}
    </div>}
  </div>;
}

export function DrinkViewer({ product }: { product: Product }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  if (!flavors.has(product.slug)) return null;
  const name = product.name[languageOf(i18n.resolvedLanguage)];
  return <>
    <button type="button" className="spin-button" aria-label={t('scene.spin', { name })} onClick={() => {
      setOpen(true);
      dialog.current?.showModal();
    }}><Rotate3D size={20} />360°</button>
    <dialog ref={dialog} className="drink-dialog" aria-label={name} onClose={() => setOpen(false)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      {open && <div>
        <h2>{name}</h2>
        <button className="close-spin" aria-label={t('scene.close')} onClick={() => dialog.current?.close()}><X /></button>
        <Cup product={product} />
      </div>}
    </dialog>
  </>;
}
