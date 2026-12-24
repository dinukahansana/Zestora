import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { animate, useInView, useMotionValue, useMotionValueEvent, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Rotate3D, ArrowDownToLine, Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatPrice, startingPrice, type Product } from '../content/catalogue';
import { languageOf } from '../i18n';
import { flavors } from './DrinkViewer';
import type { mountCarousel } from './cupScene';
import '@fontsource/anton/latin-400.css';
import './drinkCarousel.css';

const wrap = (index: number, length: number) => ((index % length) + length) % length;
const slots = [-1, 0, 1];

const garnishes: Record<string, [string, string]> = {
  'golden-mango': ['whole', 'pieces'],
  'berry-bliss': ['glass/berry-whole', 'glass/berry-pieces'],
  'green-glow': ['glass/green-whole', 'glass/green-pieces'],
  'cocoa-cloud': ['glass/chocolate', 'glass/banana'],
  'passion-cooler': ['glass/passion-half', 'glass/orange-wedge'],
};

function DrinkBackdrop({ slug }: { slug: string }) {
  const fruit = garnishes[slug];
  const leaf = slug === 'golden-mango' || slug === 'green-glow';
  return <div className="drink-backdrop" aria-hidden="true">
    <img className="iced-splash" src="/images/glass/splash.webp" alt="" />
    {fruit && fruit.map((asset, i) =>
      <img key={asset} className={'floating-fruit fruit-' + i} src={'/images/' + asset + '.webp'} alt="" />)}
    <img className="floating-fruit garnish-left" src={leaf ? '/images/glass/mint.webp' : '/images/ice.webp'} alt="" />
    <img className="floating-fruit garnish-right" src="/images/ice.webp" alt="" />
  </div>;
}

// The desktop title frames the glass. Keep arbitrary catalogue names intact.
function DrinkTitle({ name }: { name: string }) {
  const words = name.trim().split(/\s+/);
  const split = words.length === 2 && words.every(word => word.length <= 7);
  return <h2 className="carousel-name" data-split={split}>
    {split ? <><span>{words[0]}</span>{' '}<span>{words[1]}</span></> : name}
  </h2>;
}

interface Props { products: Product[]; fullscreen?: boolean; start?: string }

function GlassStage({ products, fullscreen = false, start }: Props) {
  const { t, i18n } = useTranslation();
  const language = languageOf(i18n.resolvedLanguage);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(() => Math.max(0, products.findIndex(item => item.slug === start)));
  const root = useRef<HTMLElement>(null);
  const near = useInView(root, { margin: '100px 0px', once: true });
  const visible = useInView(root, { amount: .1 });
  const [inspect, setInspect] = useState(false);
  const [top, setTop] = useState(false);
  const [paused, setPaused] = useState(false);
  const yaw = useMotionValue(0);
  const tilt = useMotionValue(0);
  const clock = useRef(0);
  const [ready, setReady] = useState(false);
  const position = useMotionValue(index);
  const entrance = useMotionValue(reduced ? 1 : 0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof mountCarousel> | null>(null);
  const gesture = useRef<{ id: number; x: number; y: number; angle: number; pitch: number } | null>(null);
  const swiped = useRef(false);
  const count = products.length;
  const active = products[wrap(index, count)];
  const name = active.name[language];

  function draw() {
    scene.current?.place(position.get(), entrance.get(), yaw.get(), tilt.get(), clock.current);
  }
  useMotionValueEvent(yaw, 'change', draw);
  useMotionValueEvent(tilt, 'change', draw);
  useMotionValueEvent(position, 'change', draw);
  useMotionValueEvent(entrance, 'change', draw);

  // Idle motion is time-based and only renders while a full-screen glass is in view.
  useEffect(() => {
    if (!fullscreen || !ready || !visible || paused || inspect || reduced) return;
    let frame = 0;
    let last = performance.now();
    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      if (now - last < 1000 / 30) return;
      if (!gesture.current) {
        clock.current += Math.min(.07, (now - last) / 1000);
        draw();
      }
      last = now;
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [fullscreen, ready, visible, paused, inspect, reduced]);

  useEffect(() => {
    if (!near) return;
    const target = canvas.current!;
    let alive = true;
    function fallback() {
      if (alive) {
        setReady(false);
        setInspect(false);
        setTop(false);
      }
    }
    target.addEventListener('webglcontextlost', fallback);
    if (target.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })) {
      import('./cupScene').then(({ mountCarousel }) => {
        if (!alive) return;
        const drinks: [string, string][] = products.map(item => [item.slug, flavors.get(item.slug)!]);
        scene.current = mountCarousel(target, drinks, fallback, fullscreen);
        draw();
        setReady(true);
        if (!reduced) animate(entrance, 1, { duration: .85, ease: [.18, .78, .3, 1] });
      }).catch(fallback);
    }
    return () => {
      alive = false;
      position.stop();
      entrance.stop();
      yaw.stop();
      tilt.stop();
      target.removeEventListener('webglcontextlost', fallback);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [near]);

  function view(fromAbove: boolean, inspecting = true) {
    setInspect(inspecting);
    setTop(fromAbove);
    const target = fromAbove ? 1 : 0;
    if (reduced) tilt.jump(target);
    else animate(tilt, target, { duration: .72, ease: [.3, 0, .15, 1] });
    if (!inspecting) yaw.jump(0);
  }

  function move(step: number) {
    if (inspect) view(false, false);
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
    if (inspect) {
      if (!swiped.current && Math.hypot(dx, dy) < 6) return;
      swiped.current = true;
      yaw.jump(start.angle + dx * .018);
      const pitch = Math.min(1, Math.max(0, start.pitch + dy / (event.currentTarget.clientHeight * .45)));
      tilt.jump(pitch);
      setTop(pitch > .78);
      return;
    }
    if (!swiped.current && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy))) return;
    swiped.current = true;
    const delta = dx / (event.currentTarget.clientWidth * (fullscreen ? .8 : 1 / 3));
    if (!reduced) position.jump(index - Math.max(-1, Math.min(1, delta)));
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    gesture.current = null;
    if (!swiped.current || inspect) return;
    const threshold = Math.min(46, event.currentTarget.clientWidth * .095);
    const dx = event.clientX - start.x;
    move(event.type === 'pointerup' && Math.abs(dx) >= threshold ? -Math.sign(dx) : 0);
  }

  return <section ref={root} className="drink-carousel" data-full={fullscreen} data-inspect={inspect}
    data-top={top} data-paused={paused || !visible || inspect} data-drink={active.slug} aria-label={t('menu.carousel')}
    onKeyDown={event => {
      if (inspect && event.key === 'Escape') { view(false, false); return; }
      if (inspect && event.key.startsWith('Arrow')) {
        event.preventDefault();
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') view(event.key === 'ArrowUp');
        else yaw.jump(yaw.get() + (event.key === 'ArrowRight' ? .42 : -.42));
        return;
      }
      if (count < 2 || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }
    }}>
    {fullscreen && near && <DrinkBackdrop key={active.slug} slug={active.slug} />}
    <div className="container-wide carousel-layout">
      <div className="carousel-copy">
        {fullscreen ? <p className="eyebrow">{t('showroom.title')}</p> : <h1 className="eyebrow">{t('menu.title')}</h1>}
        <div key={active.slug} className="carousel-details" aria-live="polite" aria-atomic="true">
          {fullscreen ? <DrinkTitle name={name} /> : <p className="carousel-name">{name}</p>}
          <p className="carousel-ingredients">{active.ingredients.map(item => item[language]).join(' · ')}</p>
          <div className="carousel-order">
            <Link className="order-link" to={'/menu/' + active.slug}>
              {t(fullscreen ? 'showroom.order' : 'scene.order')} <ArrowUpRight size={19} aria-hidden="true" />
            </Link>
            <span>{t('common.from', { price: formatPrice(startingPrice(active), language) })}</span>
          </div>
        </div>
      </div>
      <div className="carousel-stage">
        <div className="glass-track" data-ready={ready}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0 || (count < 2 && !inspect)) return;
            swiped.current = false;
            gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, angle: yaw.get(), pitch: tilt.get() };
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
          {(!fullscreen && count > 1 ? slots : [0]).map(slot => {
            const item = products[wrap(index + slot, count)];
            return <Link key={slot} className="glass-target" data-slot={slot} to={'/menu/' + item.slug}
              aria-label={t('menu.orderDrink', { name: item.name[language] })}
              aria-current={slot === 0 ? 'true' : undefined} draggable={false}>
              {near && !ready && <img key={item.slug} src={item.image} alt="" draggable={false} />}
            </Link>;
          })}
        </div>
        {fullscreen && ready && <div className="glass-tools">
          <button aria-pressed={inspect} onClick={() => view(false, !inspect)}>
            <Rotate3D size={19} /> {inspect ? t('showroom.done') : '360°'}
          </button>
          <button aria-pressed={top} onClick={() => view(!top, !top)}>
            <ArrowDownToLine size={18} /> {t(top ? 'showroom.front' : 'showroom.top')}
          </button>
          {!reduced && !inspect && <button aria-label={t(paused ? 'showroom.play' : 'showroom.pause')}
            onClick={() => setPaused(value => !value)}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>}
        </div>}
        {count > 1 && <div className="carousel-controls">
          <button onClick={() => move(-1)} aria-label={t(fullscreen ? 'showroom.previous' : 'flavor.prev')}><ArrowLeft size={20} /></button>
          {fullscreen && <span className="glass-hint">{t(inspect ? 'showroom.drag' : 'showroom.swipe')}</span>}
          <div className="carousel-dots" aria-hidden="true">
            {products.map(item => <i key={item.slug} data-active={item === active} />)}
          </div>
          <button onClick={() => move(1)} aria-label={t(fullscreen ? 'showroom.next' : 'flavor.next')}><ArrowRight size={20} /></button>
        </div>}
      </div>
    </div>
  </section>;
}

export function DrinkCarousel(props: Props) {
  const { products, start } = props;
  if (!products.length) return null;
  // Remount only when the lineup changes, never on search, sorting or language changes.
  return <GlassStage key={[start, ...products.map(item => item.slug)].join('/')} {...props} />;
}
