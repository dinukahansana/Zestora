import { useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ArrowDown, ArrowUpRight, RotateCcw } from 'lucide-react';
import { Cup } from './DrinkViewer';
import type { Product } from '../content/catalogue';
import { languageOf } from '../i18n';
import './story.css';

const phase = (value: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));

export function DrinkStory({ product }: { product: Product }) {
  const { t, i18n } = useTranslation();
  const section = useRef<HTMLElement>(null);
  const active = useInView(section, { margin: '180px 0px' });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active) return;
    const target = section.current!;
    let frame = 0;
    function measure() {
      frame = 0;
      const rect = target.getBoundingClientRect();
      const travel = rect.height - target.firstElementChild!.clientHeight;
      setProgress(phase(-rect.top, 0, Math.max(1, travel)));
    }
    function update() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    measure();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [active]);

  const name = product.name[languageOf(i18n.resolvedLanguage)];
  const prefix = product.slug === 'golden-mango' ? '' : product.slug === 'berry-bliss' ? 'glass/berry-' : 'glass/green-';
  const cut = phase(progress, .07, .21);
  const blend = phase(progress, .23, .4);
  const splash = phase(progress, .26, .35) * (1 - phase(progress, .35, .47));
  const reveal = phase(progress, .32, .44);
  // Leave the last stretch pinned so visitors can stop scrolling and grab the glass.
  const pour = phase(progress, .43, .79);
  const ready = pour === 1;
  const stage = progress < .16 ? 'fruit.' + product.slug : progress < .39 ? 'blend' : ready ? 'ready' : 'pour';
  return <section id="drink-story" className="drink-story" ref={section} data-flavor={product.slug} aria-label={name}>
    <div className="story-frame">
      <div className="story-copy">
        <p className="eyebrow">{name}</p>
        <h2 key={stage}>{t('story.' + stage)}</h2>
        <div className="mix-progress" aria-hidden="true"><i style={{ transform: 'scaleX(' + Math.min(progress / .79, 1) + ')' }} /></div>
        {ready ? <div className="story-actions">
          <Link to={'/menu/' + product.slug} className="order-link">{t('scene.order')} <ArrowUpRight size={19} /></Link>
          <button onClick={() => section.current?.scrollIntoView({ behavior: 'smooth' })}><RotateCcw size={17} /> {t('story.replay')}</button>
        </div> : <p className="mix-hint"><ArrowDown size={18} /> {t('story.scroll')}</p>}
      </div>
      {active && <div className="story-stage">
        <img src={'/images/' + prefix + 'whole.webp'} alt="" style={{ opacity: 1 - cut,
          transform: 'rotate(' + (-14 + progress * 110) + 'deg) scale(' + (1 + cut * .18) + ')' }} />
        <img src={'/images/' + prefix + 'pieces.webp'} alt="" style={{ opacity: cut * (1 - blend),
          transform: 'translateY(' + (blend * 22 - 6) + '%) rotate(' + (cut * 20 + blend * 115) + 'deg) scale(' + (1 - .72 * blend) + ')' }} />
        <img className="story-ice" src="/images/ice.webp" alt="" style={{ opacity: cut * (1 - blend),
          transform: 'translateY(' + (blend * 160 - 52) + '%) rotate(' + blend * 120 + 'deg)' }} />
        <img className="story-splash" src="/images/splash.webp" alt="" style={{ opacity: splash,
          transform: 'rotate(' + (progress * 480 - 185) + 'deg) scale(' + (.56 + splash * .58) + ')' }} />
        <div className="story-cup" style={{ opacity: reveal, transform: 'translateY(' + (1 - reveal) * 24 + '%)' }}>
          <Cup key={product.slug} product={product} progress={pour} />
        </div>
      </div>}
    </div>
  </section>;
}
