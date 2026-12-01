import { useState, useEffect } from 'react';

// Use document.documentElement.clientWidth for viewport width
const viewportIsMobile = (breakpoint: number) =>
  (document.documentElement.clientWidth || window.innerWidth) < breakpoint;

export function useIsMobile(breakpoint: number = 768): boolean {
  // Measure synchronously so the first render already uses the right layout.
  const [isMobile, setIsMobile] = useState<boolean>(() => viewportIsMobile(breakpoint));

  useEffect(() => {
    const checkIsMobile = () => setIsMobile(viewportIsMobile(breakpoint));

    checkIsMobile();

    const debouncedResize = debounce(checkIsMobile, 100);
    window.addEventListener('resize', debouncedResize);

    return () => {
      window.removeEventListener('resize', debouncedResize);
    };
  }, [breakpoint]);

  return isMobile;
}

function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: number;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait) as unknown as number;
  };
}