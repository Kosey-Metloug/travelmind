import { useEffect, useRef, useState, type ReactNode } from "react";
import { Skeleton } from "./ui/Skeleton";

/**
 * Mounts expensive children (maps, charts) only when they approach the viewport.
 * Keeps initial JS and layout work small while preserving a stable placeholder.
 */
export function Deferred({
  children,
  className,
  minHeight = 260,
  fallback,
  rootMargin = "320px",
}: {
  children: ReactNode;
  className?: string;
  minHeight?: number;
  fallback?: ReactNode;
  rootMargin?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={ref} className={className} style={{ minHeight }}>
      {visible ? children : (fallback ?? <Skeleton className="h-full w-full" />)}
    </div>
  );
}
