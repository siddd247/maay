import { createContext, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Transition, Variants } from 'framer-motion';

/**
 * Maay Motion System - iOS-like, calm, snappy, 60fps
 * Hardware accelerated: Animate ONLY transform and opacity.
 */

/**
 * Shared scroll container context so useScroll({ container }) can listen
 * to the actual scrolling element (.contentShell) instead of window.
 */
export const ScrollContainerContext = createContext<RefObject<HTMLElement | null>>({ current: null });

export const DURATIONS = {
  fast: 0.15,
  base: 0.28,
  slow: 0.45,
} as const;

export const EASINGS = {
  standard: [0.22, 1, 0.36, 1] as const, // cubic-bezier(0.22, 1, 0.36, 1)
  easeOut: [0, 0, 0.2, 1] as const,
  easeInOut: [0.4, 0, 0.2, 1] as const,
} as const;

export const SPRINGS = {
  spring: {
    type: 'spring',
    stiffness: 380,
    damping: 32,
    mass: 0.8,
  } as Transition,
  dock: {
    type: 'spring',
    stiffness: 400,
    damping: 28,
    mass: 0.6,
  } as Transition,
  badge: {
    type: 'spring',
    stiffness: 480,
    damping: 24,
    mass: 0.7,
  } as Transition,
  sheet: {
    type: 'spring',
    stiffness: 320,
    damping: 32,
    mass: 0.9,
  } as Transition,
} as const;

/**
 * Shared Motion Variants
 */
export const fadeUpVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.base,
      ease: EASINGS.standard,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: {
      duration: DURATIONS.fast,
      ease: EASINGS.standard,
    },
  },
};

export const fadeInVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: {
      duration: DURATIONS.base,
      ease: EASINGS.standard,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: DURATIONS.fast,
    },
  },
};

export const scaleInVariants: Variants = {
  initial: { opacity: 0, scale: 0.97 },
  animate: {
    opacity: 1,
    scale: 1,
    transition: SPRINGS.spring,
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    transition: {
      duration: DURATIONS.fast,
    },
  },
};

export const badgePopVariants: Variants = {
  initial: { opacity: 0, scale: 0.6 },
  animate: {
    opacity: 1,
    scale: 1,
    transition: SPRINGS.badge,
  },
  exit: {
    opacity: 0,
    scale: 0.6,
    transition: {
      duration: DURATIONS.fast,
    },
  },
};

export const staggerContainerVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

export const listItemVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.22,
      ease: EASINGS.standard,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: {
      duration: DURATIONS.fast,
      ease: EASINGS.standard,
    },
  },
};

/**
 * Helper to strip transforms when user prefers reduced motion.
 */
export function getReducedVariant(variants: Variants, shouldReduce: boolean): Variants {
  if (!shouldReduce) return variants;

  const reduced: Variants = {};
  for (const [key, value] of Object.entries(variants)) {
    if (typeof value === 'object' && value !== null) {
      const { y: _y, x: _x, scale: _scale, ...rest } = value as Record<string, unknown>;
      reduced[key] = {
        ...rest,
        opacity: (value as { opacity?: number }).opacity ?? (key === 'initial' || key === 'exit' ? 0 : 1),
        transition: { duration: DURATIONS.fast },
      };
    } else {
      reduced[key] = value;
    }
  }
  return reduced;
}

/**
 * Global hook to respect prefers-reduced-motion safely
 */
export function useReducedMotionSafe(): boolean {
  const reduced = useReducedMotion();
  return Boolean(reduced);
}

/**
 * Press/hover props for interactive cards and buttons
 */
export const pressableMotion = {
  whileTap: { scale: 0.97, transition: SPRINGS.spring },
  whileHover: { y: -2, transition: { duration: DURATIONS.fast, ease: EASINGS.standard } },
};
