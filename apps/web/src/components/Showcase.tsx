import { useSceneMotion } from './useSceneMotion';
import { useState, useRef } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Product } from '../content/catalogue';
import type { StorefrontContent } from '../content/shopSettings';
import { languageOf } from '../i18n';
import { DrinkCarousel } from './DrinkCarousel';
import { DrinkViewer, flavors } from './DrinkViewer';
import { HeroArtwork } from './HeroArtwork';
import { AnimatePresence, useInView, useReducedMotion } from 'framer-motion';
import { DrinkStory } from './DrinkStory';
import './showcase.css';

// Campaign copy describes the drink even when the shop groups it in a seasonal collection.
const campaigns = [
  { slug: 'golden-mango', label: 'scene.juice' },
  { slug: 'berry-bliss', label: 'scene.smoothie' },
  { slug: 'green-glow', label: 'scene.green' },
];

interface Props {
  products: Product[];
  content?: StorefrontContent | null;
}

export function Showcase({ products, content }: Props) {
  const { t, i18n } = useTranslation();
  const language = languageOf(i18n.resolvedLanguage);
  const reduced = useReducedMotion() || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const [paused, setPaused] = useState(false);
  const hero = useSceneMotion(paused || !!reduced);
  const visible = useInView(hero, { initial: true });
  const [selected, select] = useState('golden-mango');
  const start = useRef<{ x: number; y: number } | null>(null);
  const drinks = campaigns.flatMap(campaign => {
    const product = products.find(item => item.slug === campaign.slug && item.available);
    return product ? [{ ...product, label: campaign.label }] : [];
  });
  const index = Math.max(0, drinks.findIndex(item => item.slug === selected));
  function move(delta: number) {
    if (drinks.length) select(drinks[(index + delta + drinks.length) % drinks.length].slug);
  }
  const custom = content?.heroImage || content?.text.heroFirst[language] || content?.text.heroLast[language] || content?.text.heroDescription[language];
  const product = custom ? undefined : drinks[index];
  const name = product?.name[language];
  const [first, ...last] = name?.split(' ') ?? [];
  const image = product ? '/images/' + product.slug : '';
  return <>
    <section ref={hero} className="showcase" data-flavor={product?.slug} data-paused={paused || !visible || !!reduced}
      onTouchStart={event => {
        start.current = null;
        if (!product || event.touches.length !== 1 || (event.target as Element).closest('dialog')) return;
        start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }}
      onTouchEnd={event => {
        if (!start.current) return;
        const dx = event.changedTouches[0].clientX - start.current.x;
        const dy = event.changedTouches[0].clientY - start.current.y;
        start.current = null;
        if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1);
      }}
      onTouchCancel={() => { start.current = null; }}>
      {product ? <AnimatePresence initial={false}>
        <HeroArtwork key={image} slug={product.slug} name={product.name[language]} animate={!reduced} />
      </AnimatePresence> : <div className="scene-art">
        <img className="custom-art" src={content?.heroImage || '/images/hero.webp'}
          alt={content?.heroAlt[language] || t('home.heroAlt')} fetchPriority="high" />
      </div>}
      <div className="scene-body" aria-live="polite">
        <div className="scene-copy" key={image}>
          {product && <p className="eyebrow">{t(product.label)}</p>}
          <h1 className={name && name.length < 16 ? '' : 'long-title'}>
            <span>{first || content?.text.heroFirst[language] || t('home.heroFirst')}</span>{' '}
            <em>{name ? last.join(' ') : content?.text.heroLast[language] || t('home.heroLast')}</em>
          </h1>
          <p className="scene-description">{product?.description[language] || content?.text.heroDescription[language] || t('home.heroDescription')}</p>
          <div className="scene-actions">
            <Link to={product ? '/menu/' + product.slug : '/menu'} className="order-link">
              {product ? t('scene.order') : t('nav.order')} <ArrowUpRight />
            </Link>
            <Link to={product ? '/menu' : '/about'} className="explore-link">
              {product ? t('scene.explore') : t('home.storyLink')} <ArrowRight size={20} />
            </Link>
          </div>
        </div>
      </div>
      {product && (reduced ? <DrinkViewer key={product.slug} product={product} /> :
        <button className="spin-button mix-button" aria-label={t('story.start')}
          onClick={() => document.getElementById('drink-story')?.scrollIntoView({ behavior: 'smooth' })}>
          <ArrowDown size={18} /> {t('story.mix')} · 360°
        </button>)}
      {product && <div className="scene-controls">
        <div className="scene-arrows">
          {drinks.length > 1 && <>
            <button aria-label={t('flavor.prev')} onClick={() => move(-1)}><ArrowLeft /></button>
            <button aria-label={t('flavor.next')} onClick={() => move(1)}><ArrowRight /></button>
            <span aria-hidden="true">0{index + 1}</span>
            <div className="scene-progress"><i style={{ width: (index + 1) * 100 / drinks.length + '%' }} /></div>
            <span aria-hidden="true">0{drinks.length}</span>
          </>}
          {!reduced && <button className="motion-toggle" aria-label={t(paused ? 'flavor.play' : 'flavor.pause')}
            onClick={() => setPaused(value => !value)}>
            {paused ? <Play size={17} fill="currentColor" /> : <Pause size={17} fill="currentColor" />}
          </button>}
        </div>
        {drinks.length > 1 && <div className="flavors">
          {drinks.map(item => <button key={item.slug} aria-label={item.name[language]} aria-pressed={item === product}
            onClick={() => select(item.slug)}>
            <img alt="" src={'/images/' + item.slug + '-thumb.webp'} width={92} height={92} />
          </button>)}
        </div>}
      </div>}
    </section>
    {!reduced && drinks[index] && <DrinkStory product={drinks[index]} />}
    <DrinkCarousel fullscreen start={product?.slug} products={products.filter(item => item.available && flavors.has(item.slug))} />
  </>;
}
