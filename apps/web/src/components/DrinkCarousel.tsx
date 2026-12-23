import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatPrice, startingPrice, type Product } from '../content/catalogue';
import { languageOf } from '../i18n';
import { flavors } from './DrinkViewer';
import type { mountCarousel } from './cupScene';
import './drinkCarousel.css';

const wrap = (index: number, length: number) => ((index % length) + length) % length;
const slots = [-1, 0, 1];

function GlassStage({ products }: { products: Product[] }) {
  const { t, i18n } = useTranslation();
  const language = languageOf(i18n.resolvedLanguage);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const position = useMotionValue(0);
  const entrance = useMotionValue(reduced ? 1 : 0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof mountCarousel> | null>(null);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const count = products.length;
  const active = products[wrap(index, count)];
  const name = active.name[language];

  function draw() {
    scene.current?.place(position.get(), entrance.get());
  }
  useMotionValueEvent(position, 'change', draw);
  useMotionValueEvent(entrance, 'change', draw);

  useEffect(() => {
    const target = canvas.current!;
    let alive = true;
    function fallback() {
      if (alive) setReady(false);
    }
    target.addEventListener('webglcontextlost', fallback);
    if (target.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })) {
      import('./cupScene').then(({ mountCarousel }) => {
        if (!alive) return;
        const drinks: [string, string][] = products.map(item => [item.slug, flavors.get(item.slug)!]);
        scene.current = mountCarousel(target, drinks, fallback);
        draw();
        setReady(true);
        if (!reduced) animate(entrance, 1, { duration: .85, ease: [.18, .78, .3, 1] });
      }).catch(fallback);
    }
    return () => {
      alive = false;
      position.stop();
      entrance.stop();
      target.removeEventListener('webglcontextlost', fallback);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  function move(step: number) {
    const next = index + step;
    setIndex(next);
    if (reduced) position.jump(next);
    else animate(position, next, { type: 'spring', stiffness: 180, damping: 24, mass: .85 });
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!swiped.current && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy))) return;
    swiped.current = true;
    const delta = dx / (event.currentTarget.clientWidth / 3);
    if (!reduced) position.jump(index - Math.max(-1, Math.min(1, delta)));
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    gesture.current = null;
    if (!swiped.current) return;
    const threshold = Math.min(46, event.currentTarget.clientWidth * .095);
    const dx = event.clientX - start.x;
    move(event.type === 'pointerup' && Math.abs(dx) >= threshold ? -Math.sign(dx) : 0);
  }

  return <section className="drink-carousel" data-drink={active.slug} aria-label={t('menu.carousel')}
    onKeyDown={event => {
      if (count < 2 || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }
    }}>
    <div className="container-wide carousel-layout">
      <div className="carousel-copy">
        <h1 className="eyebrow">{t('menu.title')}</h1>
        <div key={active.slug} className="carousel-details" aria-live="polite" aria-atomic="true">
          <p className="carousel-name">{name}</p>
          <p className="carousel-ingredients">{active.ingredients.map(item => item[language]).join(' · ')}</p>
          <div className="carousel-order">
            <Link className="order-link" to={'/menu/' + active.slug}>
              {t('scene.order')} <ArrowUpRight size={19} aria-hidden="true" />
            </Link>
            <span>{t('common.from', { price: formatPrice(startingPrice(active), language) })}</span>
          </div>
        </div>
      </div>
      <div className="carousel-stage">
        <div className="glass-track" data-ready={ready}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0 || count < 2) return;
            swiped.current = false;
            gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            // Capture on the original link so an ordinary tap still follows it.
            (event.target as HTMLElement).setPointerCapture(event.pointerId);
          }}
          onPointerMove={drag} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
          onClickCapture={event => {
            if (event.detail && swiped.current) {
              event.preventDefault();
              swiped.current = false;
            }
          }}>
          <canvas ref={canvas} aria-hidden="true" />
          {(count > 1 ? slots : [0]).map(slot => {
            const item = products[wrap(index + slot, count)];
            return <Link key={slot} className="glass-target" data-slot={slot} to={'/menu/' + item.slug}
              aria-label={t('menu.orderDrink', { name: item.name[language] })}
              aria-current={slot === 0 ? 'true' : undefined} draggable={false}>
              {!ready && <img key={item.slug} src={item.image} alt="" draggable={false} />}
            </Link>;
          })}
        </div>
        {count > 1 && <div className="carousel-controls">
          <button onClick={() => move(-1)} aria-label={t('flavor.prev')}><ArrowLeft size={20} /></button>
          <div className="carousel-dots" aria-hidden="true">
            {products.map(item => <i key={item.slug} data-active={item === active} />)}
          </div>
          <button onClick={() => move(1)} aria-label={t('flavor.next')}><ArrowRight size={20} /></button>
        </div>}
      </div>
    </div>
  </section>;
}

export function DrinkCarousel({ products }: { products: Product[] }) {
  // Remount only when the lineup changes, never on search, sorting or language changes.
  return <GlassStage key={products.map(item => item.slug).join('/')} products={products} />;
}
