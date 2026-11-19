import React, { useRef, useEffect, useState, useContext } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useScroll } from 'framer-motion';
import { useReducedMotionSafe, ScrollContainerContext } from '../../lib/motion';

/**
 * Desktop-only pointer tilt/shift (max 4px translate, 0 rotation, eased with spring)
 * Features multi-layer depth (content vs background) for authentic 3D parallax.
 * Disabled on touch and when prefers-reduced-motion is active.
 * Pauses when the tab is hidden.
 */
export function usePointerShift() {
  const shouldReduce = useReducedMotionSafe();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springX = useSpring(rawX, {
    stiffness: 300,
    damping: 30,
    mass: 0.6,
  });
  const springY = useSpring(rawY, {
    stiffness: 300,
    damping: 30,
    mass: 0.6,
  });

  const contentX = useTransform(springX, (val) => val * 0.65);
  const contentY = useTransform(springY, (val) => val * 0.65);
  const bgX = useTransform(springX, (val) => val * 1.35);
  const bgY = useTransform(springY, (val) => val * 1.35);

  const [isPointerFine, setIsPointerFine] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(hover: hover) and (pointer: fine)');
    setIsPointerFine(media.matches);
    const handler = (e: MediaQueryListEvent) => setIsPointerFine(e.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!isPointerFine || shouldReduce || document.hidden) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    // Normalized distance from center [-1, 1]
    const normX = (e.clientX - centerX) / (rect.width / 2);
    const normY = (e.clientY - centerY) / (rect.height / 2);

    // Max 4px translation
    rawX.set(Math.max(-4, Math.min(4, normX * 4)));
    rawY.set(Math.max(-4, Math.min(4, normY * 4)));
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  // Reset when reduced motion becomes active or document is hidden
  useEffect(() => {
    if (shouldReduce) {
      rawX.set(0);
      rawY.set(0);
    }
  }, [shouldReduce, rawX, rawY]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        rawX.set(0);
        rawY.set(0);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [rawX, rawY]);

  return {
    x: springX,
    y: springY,
    contentX,
    contentY,
    bgX,
    bgY,
    onPointerMove: handlePointerMove,
    onPointerLeave: handlePointerLeave,
  };
}

/**
 * Subtle Page Header Scroll Parallax
 * Fades and shifts up 6-8px as user scrolls past
 */
export function ParallaxPageHeader({
  title,
  subtitle,
  action,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const shouldReduce = useReducedMotionSafe();
  const headerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useContext(ScrollContainerContext);
  const { scrollY } = useScroll(scrollContainerRef.current ? { container: scrollContainerRef } : undefined);

  const y = useTransform(scrollY, [0, 100], [0, shouldReduce ? 0 : -8]);
  const opacity = useTransform(scrollY, [0, 120], [1, shouldReduce ? 1 : 0.88]);

  return (
    <motion.div
      ref={headerRef}
      style={{ y, opacity }}
      className={className}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
        <div>
          <h1 style={{ margin: 0 }}>{title}</h1>
          {subtitle && <p style={{ margin: '4px 0 0 0', color: 'var(--color-text-muted)' }}>{subtitle}</p>}
        </div>
        {action && <div>{action}</div>}
      </div>
    </motion.div>
  );
}
