import { useEffect, type ReactNode } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';

interface AnimatedListProps {
  className?: string;
  children: ReactNode;
}

/**
 * Auto-animated <ul> wrapper using @formkit/auto-animate that respects prefers-reduced-motion.
 */
export function AnimatedList({ className, children }: AnimatedListProps) {
  const [parent, enableAnimations] = useAutoAnimate<HTMLUListElement>({
    duration: 180,
    easing: 'ease-out',
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    enableAnimations(!mq.matches);

    const handleChange = (e: MediaQueryListEvent) => {
      enableAnimations(!e.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [enableAnimations]);

  return (
    <ul ref={parent} className={className}>
      {children}
    </ul>
  );
}
