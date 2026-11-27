import { TYPE_BY_ID } from "@travelmind/shared";
import { typeColor, typeName, typeShortName } from "../../lib/format";

export function TypeDot({ typeId, className = "" }: { typeId: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: typeColor(typeId) }}
    />
  );
}

export function TypeBadge({
  typeId,
  short = true,
  className = "",
}: {
  typeId: number;
  short?: boolean;
  className?: string;
}) {
  const color = typeColor(typeId);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-bold whitespace-nowrap ${className}`}
      style={{
        borderColor: `color-mix(in srgb, ${color} 38%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
      }}
      title={typeName(typeId)}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      {short ? typeShortName(typeId) : TYPE_BY_ID[typeId]?.name}
    </span>
  );
}
