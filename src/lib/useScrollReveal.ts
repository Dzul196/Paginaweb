import { useEffect } from 'react';

/**
 * Marks every element with the `data-reveal` attribute as it scrolls into
 * view. Falls back to fully visible content when JavaScript, IntersectionObserver
 * or reduced motion is unavailable — the CSS only hides elements once the
 * `js-reveal` root class is present (added here, only when the observer works).
 */
export function useScrollReveal() {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (targets.length === 0) return;

    document.documentElement.classList.add('js-reveal');

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );

    for (const target of targets) {
      if (target.getBoundingClientRect().top < window.innerHeight) {
        target.classList.add('revealed');
      } else {
        observer.observe(target);
      }
    }

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove('js-reveal');
    };
  }, []);
}
