import { useEffect, useState, useRef } from 'react';
import { animate } from 'framer-motion';
import { formatPaise } from '../../logic/money';
import { useReducedMotionSafe, EASINGS } from '../../lib/motion';

interface AnimatedMoneyProps {
  paise: number;
  className?: string;
  decimalClassName?: string;
  duration?: number;
}

export function AnimatedMoney({
  paise,
  className = '',
  decimalClassName = '',
  duration = 0.6,
}: AnimatedMoneyProps) {
  const shouldReduce = useReducedMotionSafe();
  const [currentPaise, setCurrentPaise] = useState(paise);
  const prevPaiseRef = useRef(paise);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (shouldReduce) {
      setCurrentPaise(paise);
      prevPaiseRef.current = paise;
      return;
    }

    const prev = isFirstRender.current ? 0 : prevPaiseRef.current;
    isFirstRender.current = false;
    prevPaiseRef.current = paise;

    if (prev === paise) {
      setCurrentPaise(paise);
      return;
    }

    const controls = animate(prev, paise, {
      duration,
      ease: EASINGS.standard,
      onUpdate: (latest) => setCurrentPaise(Math.round(latest)),
    });

    return () => controls.stop();
  }, [paise, duration, shouldReduce]);

  const { whole, decimal } = formatPaise(currentPaise);

  return (
    <span
      className={className}
      style={{
        fontVariantNumeric: 'tabular-nums',
        fontFeatureSettings: '"tnum"',
      }}
    >
      <span>{whole}</span>
      <span className={decimalClassName}>{decimal}</span>
    </span>
  );
}

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  className?: string;
  duration?: number;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  className = '',
  duration = 0.6,
}: AnimatedNumberProps) {
  const shouldReduce = useReducedMotionSafe();
  const [current, setCurrent] = useState(value);
  const prevRef = useRef(value);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (shouldReduce) {
      setCurrent(value);
      prevRef.current = value;
      return;
    }

    const prev = isFirstRender.current ? 0 : prevRef.current;
    isFirstRender.current = false;
    prevRef.current = value;

    if (prev === value) {
      setCurrent(value);
      return;
    }

    const controls = animate(prev, value, {
      duration,
      ease: EASINGS.standard,
      onUpdate: (latest) => setCurrent(latest),
    });

    return () => controls.stop();
  }, [value, duration, shouldReduce]);

  const formatted = decimals > 0 ? current.toFixed(decimals) : Math.round(current).toString();

  return (
    <span
      className={className}
      style={{
        fontVariantNumeric: 'tabular-nums',
        fontFeatureSettings: '"tnum"',
      }}
    >
      {formatted}
    </span>
  );
}
