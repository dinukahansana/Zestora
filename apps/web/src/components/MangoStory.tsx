import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Cup } from './DrinkViewer';
import type { Product } from '../content/catalogue';
import './story.css';

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function MangoStory({ product }: { product: Product }) {
  const { t } = useTranslation();
  const section = useRef<HTMLElement>(null);
  const active = useInView(section, { margin: '0px 0px -60px 0px' });
  const motionOff = useReducedMotion();
  const reduced = motionOff || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (reduced || !active) return;
    const target = section.current!;
    let frame = 0;
    function measure() {
      frame = 0;
      const rect = target.getBoundingClientRect();
      setProgress(clamp(-rect.top / Math.max(1, rect.height - target.firstElementChild!.clientHeight)));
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
  }, [active, reduced]);

  // A static browser gets the regular product grid directly after the hero.
  if (reduced) return null;
  const cut = clamp((progress - .06) * 5);
  const fall = clamp((progress - .26) * 3);
  const pour = clamp((progress - .4) * 2);
  const splash = Math.sin(pour * Math.PI);
  const stage = progress < .24 ? 'fruit' : progress < .54 ? 'blend' : progress < .85 ? 'pour' : 'ready';
  return <section className="mango-story" ref={section} aria-label={t('story.title')}>
    <div className="story-frame">
      <div className="story-copy">
        <p className="eyebrow">{t('story.title')}</p>
        <h2 key={stage}>{t('story.' + stage)}</h2>
        <Link to="/menu" className="explore-link">{t('scene.explore')} <ArrowRight size={18} /></Link>
      </div>
      {active && <div className="story-stage" aria-hidden="true">
        <img src="/images/whole.webp" alt="" style={{ opacity: 1 - cut, transform: 'rotate(' + (-16 + progress * 120) + 'deg) scale(' + (1 + cut * .22) + ')' }} />
        <img src="/images/pieces.webp" alt="" style={{ opacity: cut * (1 - fall), transform: 'translateY(' + (fall * 50 - 12) + '%) rotate(' + (cut * 20 + fall * 65) + 'deg)' }} />
        <img className="story-ice" src="/images/ice.webp" alt="" style={{ opacity: cut * (1 - fall), transform: 'translateY(' + (fall * 195 - 40) + '%) rotate(' + fall * 120 + 'deg)' }} />
        <div className="juice-stream" style={{ opacity: splash, scale: String(splash) + ' 1' }} />
        <div className="story-cup" style={{ opacity: fall, transform: 'translateY(' + (1 - fall) * 38 + '%)' }}>
          <Cup product={product} progress={pour} />
        </div>
        <img className="story-wave" src="/images/splash.webp" alt="" style={{ opacity: splash, transform: 'scale(' + (.45 + splash * .84) + ') rotate(' + (pour * 58 - 48) + 'deg)' }} />
      </div>}
    </div>
  </section>;
}
