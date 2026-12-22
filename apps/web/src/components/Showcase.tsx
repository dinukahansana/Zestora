import { ArrowRight, ArrowUpRight } from 'lucide-react';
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
  const drink = products.find(item => item.slug === 'golden-mango' && item.available);
  const custom = content?.heroImage || content?.text.heroFirst[language] || content?.text.heroLast[language] || content?.text.heroDescription[language];
  const product = custom ? undefined : drink;
  const name = product?.name[language];
  const [first, ...last] = name?.split(' ') ?? [];
  const image = product ? '/images/' + product.slug : '';
  const category = categories.find(item => item.slug === product?.category);
  return (
    <section className="showcase" data-flavor={product?.slug}>
      <div className="scene-art">
        {product ? <picture>
          <source media="(max-width: 650px)" srcSet={image + '-small.webp'} />
          <img src={image + '.webp'} alt={name} fetchPriority="high" />
        </picture> : <img className="custom-art" src={content?.heroImage || '/images/hero.webp'}
          alt={content?.heroAlt[language] || t('home.heroAlt')} fetchPriority="high" />}
      </div>
      <div className="scene-body">
        <div className="scene-copy">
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
      {product && <DrinkViewer product={product} />}
    </section>
  );
}
