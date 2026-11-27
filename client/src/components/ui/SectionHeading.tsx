import clsx from "clsx";
import type { ReactNode } from "react";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  className?: string;
  action?: ReactNode;
}) {
  return (
    <div
      className={clsx(
        "flex flex-col gap-5",
        align === "center" && "items-center text-center",
        action && "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={clsx("max-w-3xl", align === "center" && "mx-auto")}>
        {eyebrow ? (
          <p className="mb-3 text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-balance text-3xl leading-[1.05] font-semibold sm:text-4xl lg:text-[2.75rem]">
          {title}
        </h2>
        {description ? (
          <div className="text-pretty mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
            {description}
          </div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
