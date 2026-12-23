import { useId, useState } from 'react';
import { motion, useIsPresent } from 'framer-motion';
import './heroMotion.css';

// Both image sizes share this composition. Keep masks in artwork coordinates
// so the loose ingredients stay aligned at every crop, including portrait.
const art = {
  'golden-mango': {
    shade: '#082810', light: '#6d6c26', low: '#263a11',
    fruit: 'M405 152 L438 125 Q444 124 463 155 L459 165 L427 187 Q414 181 405 152Z',
    garnish: 'M664 183 L732 115 Q759 135 745 172 Q723 216 663 189Z',
    ice: 'M628 322 L647 283 Q672 281 691 300 L672 339 L659 344 L633 331Z',
  },
  'berry-bliss': {
    shade: '#360412', light: '#711c2e', low: '#420919',
    fruit: 'M394 171 Q395 148 430 133 Q447 127 458 147 Q460 170 423 191 Q403 198 394 171Z',
    garnish: 'M674 188 Q686 141 706 131 L718 130 L718 114 L726 126 L731 117 L734 132 L752 130 L742 141 L762 157 L747 155 Q747 184 689 201 Q672 204 674 188Z',
    ice: 'M630 340 L648 301 Q668 296 691 311 L693 323 L665 358 L632 344Z',
  },
  'green-glow': {
    shade: '#02311f', light: '#214e23', low: '#0a3419',
    fruit: 'M382 176 L440 133 Q468 136 459 171 Q448 205 400 200 Q381 193 382 176Z',
    garnish: 'M669 180 L736 138 Q752 152 739 180 Q724 209 679 197Z',
    ice: 'M631 322 L650 283 Q680 284 694 302 L672 342 L662 345 L632 329Z',
  },
};

function Ingredients({ slug, source }: { slug: string; source: string }) {
  const id = useId();
  const recipe = art[slug as keyof typeof art];
  if (!recipe) return null;
  const pieces = [
    { kind: 'chill', x: 383, y: 119, path: 'M351 121 L372 93 L386 88 L415 115 L412 125 L386 149 L372 145 L351 128Z' },
    { kind: 'leaf', x: 441, y: 88, path: 'M414 58 Q468 53 466 120 Q424 115 414 58Z' },
    { kind: 'fruit', x: 427, y: 163, path: recipe.fruit },
    { kind: 'garnish', x: 716, y: 163, path: recipe.garnish },
    { kind: 'ice', x: 661, y: 317, path: recipe.ice },
  ];
  return <svg className="loose-fruit" aria-hidden="true" viewBox="0 0 800 501" preserveAspectRatio="none">
    <defs>
      <image id={id} href={source} width="800" height="501" preserveAspectRatio="none" />
      <linearGradient id={id + '-light'} x2=".3" y2="1">
        <stop stopColor={recipe.light} />
        <stop offset="1" stopColor={recipe.low} />
      </linearGradient>
      {pieces.map(({ kind, path }) => <clipPath id={id + kind} key={kind}><path d={path} /></clipPath>)}
    </defs>
    <g className="fruit-shadows">
      {pieces.map(({ kind, path }) => {
        const color = kind === 'garnish' ? 'url(#' + id + '-light)' : kind === 'ice' ? recipe.low : recipe.shade;
        return <path key={kind} d={path} strokeWidth="5" fill={color} stroke={color} />;
      })}
    </g>
    {pieces.map(({ kind, x, y }) => <g key={kind} className={'ingredient ' + kind}
      style={{ transformOrigin: x + 'px ' + y + 'px' }}>
      <g className="toss" style={{ transformOrigin: x + 'px ' + y + 'px' }}>
        <use href={'#' + id} clipPath={'url(#' + id + kind + ')'} />
      </g>
    </g>)}
  </svg>;
}

interface Props { slug: string; name: string; animate: boolean }

export function HeroArtwork({ slug, name, animate }: Props) {
  const [source, setSource] = useState('');
  const present = useIsPresent();
  const image = '/images/' + slug;
  return <motion.div className="scene-art" aria-hidden={!present} data-motion={animate}
    exit={{ opacity: 0, transition: { duration: animate ? .56 : 0 } }}>
    <div className="hero-camera">
      <div className="hero-shot">
        <picture>
          <source media="(max-width: 650px)" srcSet={image + '-small.webp'} />
          <img src={image + '.webp'} alt={name} fetchPriority="high" onLoad={event => setSource(event.currentTarget.currentSrc)} />
        </picture>
        {source && animate && <>
          <Ingredients slug={slug} source={source} />
          <div className="glass-light" aria-hidden="true" />
          <div className="spray" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </div>
        </>}
      </div>
    </div>
  </motion.div>;
}
