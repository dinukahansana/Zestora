import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

export function useSceneMotion() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!ref.current || reduced || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const section = ref.current;
    let frame = 0;
    function reset() {
      cancelAnimationFrame(frame);
      section.style.removeProperty('--sway-x');
      section.style.removeProperty('--sway-y');
      section.style.removeProperty('--pull-x');
      section.style.removeProperty('--pull-y');
    }
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bounds = section.getBoundingClientRect();
        const link = section.querySelector('.order-link')?.getBoundingClientRect();
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        const dx = link ? event.clientX - link.left - link.width / 2 : 0;
        const dy = link ? event.clientY - link.top - link.height / 2 : 0;
        const force = Math.max(0, 1 - Math.hypot(dx, dy) / 140) * .16;
        section.style.setProperty('--sway-x', (x / bounds.width - .5) * 18 + 'px');
        section.style.setProperty('--sway-y', (y / bounds.height - .5) * 14 + 'px');
        section.style.setProperty('--pull-x', dx * force + 'px');
        section.style.setProperty('--pull-y', dy * force + 'px');
      });
    }
    section.addEventListener('pointermove', move);
    section.addEventListener('pointerleave', reset);
    return () => {
      reset();
      section.removeEventListener('pointermove', move);
      section.removeEventListener('pointerleave', reset);
    };
  }, [reduced]);
  return ref;
}
