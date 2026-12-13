import logoUrl from "../assets/Aurabuild Construction Intelligence Logo.png";
import { cn } from "../utils/cn";

type BrandMarkProps = {
  className?: string;
  compact?: boolean;
  inverse?: boolean;
};

export function BrandMark({ className, compact = false }: BrandMarkProps) {
  return (
    <div className={cn("brand-mark-shell inline-flex items-center rounded-2xl border border-line/80 p-1.5 shadow-md shadow-secondary/10", className)}>
      <img
        src={logoUrl}
        alt="AURABUILD Construction Intelligence"
        className={cn("brand-mark-image block h-auto max-w-full object-contain", compact ? "w-[112px] sm:w-[144px]" : "w-[180px]")}
      />
    </div>
  );
}
