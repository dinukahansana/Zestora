import { useSceneMotion } from './useSceneMotion';
import { useState, useRef } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Category, Product } from '../content/catalogue';
import type { StorefrontContent } from '../content/shopSettings';
import { languageOf } from '../i18n';
import { DrinkViewer } from './DrinkViewer';
import './showcase.css';

interface Props {
  products: Product[];
  categories: Category[];
  content?: StorefrontContent | null;
}

export function Showcase({ products, categories, content }: Props) {
  const { t, i18n } = useTranslation();
  const language = languageOf(i18n.resolvedLanguage);
  const hero = useSceneMotion();
  const [selected, select] = useState('golden-mango');
  const start = useRef<{ x: number; y: number } | null>(null);
  const drinks = ['golden-mango', 'berry-bliss', 'green-glow'].flatMap(slug =>
    products.filter(item => item.slug === slug && item.available));
  const index = Math.max(0, drinks.findIndex(item => item.slug === selected));
  function move(delta: number) {
    if (drinks.length) select(drinks[(index + delta + drinks.length) % drinks.length].slug);
  }
  const custom = content?.heroImage || content?.text.heroFirst[language] || content?.text.heroLast[language] || content?.text.heroDescription[language];
  const product = custom ? undefined : drinks[index];
  const name = product?.name[language];
  const [first, ...last] = name?.split(' ') ?? [];
  const image = product ? '/images/' + product.slug : '';
  const category = categories.find(item => item.slug === product?.category);
  return (
    <section ref={hero} className="showcase" data-flavor={product?.slug}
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
      <div className="scene-art" key={image}>
        {product ? <picture>
          <source media="(max-width: 650px)" srcSet={image + '-small.webp'} />
          <img src={image + '.webp'} alt={name} fetchPriority="high" />
        </picture> : <img className="custom-art" src={content?.heroImage || '/images/hero.webp'}
          alt={content?.heroAlt[language] || t('home.heroAlt')} fetchPriority="high" />}
      </div>
      {product && <div className="fresh-drops" aria-hidden="true">
        <i /><i /><i /><i /><i />
      </div>}
      <div className="scene-body" aria-live="polite">
        <div className="scene-copy" key={image}>
          {category && <p className="eyebrow">{category.name[language]}</p>}
          <h1 className={name && name.length < 16 ? '' : 'long-title'}>
            {first || content?.text.heroFirst[language] || t('home.heroFirst')}{' '}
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
      {product && <DrinkViewer key={product.slug} product={product} />}
      {product && drinks.length > 1 && <div className="scene-controls">
        <div className="scene-arrows">
          <button aria-label={t('flavor.prev')} onClick={() => move(-1)}><ArrowLeft /></button>
          <button aria-label={t('flavor.next')} onClick={() => move(1)}><ArrowRight /></button>
          <span aria-hidden="true">0{index + 1}</span>
          <div className="scene-progress"><i style={{ width: (index + 1) * 100 / drinks.length + '%' }} /></div>
          <span aria-hidden="true">0{drinks.length}</span>
        </div>
        <div className="flavors">
          {drinks.map(item => <button key={item.slug} aria-label={item.name[language]} aria-pressed={item === product}
            onClick={() => select(item.slug)}>
            <img alt="" src={'/images/' + item.slug + '-thumb.webp'} width={92} height={92} />
          </button>)}
        </div>
      </div>}
    </section>
  );
}
