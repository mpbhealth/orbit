import Image from "next/image";
import { cn } from "@/lib/utils/cn";
import { ARYX_BRAND } from "@/lib/aryx-brand";

type LogoSize = "sm" | "md" | "lg" | "xl";
type LogoVariant = "dark" | "light";

const SIZE_MAP: Record<
  LogoSize,
  { text: string; sub: string; mark: number; gap: string }
> = {
  sm: { text: "text-sm", sub: "text-[10px]", mark: 28, gap: "gap-0.5" },
  md: { text: "text-base", sub: "text-[11px]", mark: 36, gap: "gap-0.5" },
  lg: { text: "text-xl", sub: "text-xs", mark: 48, gap: "gap-1" },
  xl: { text: "text-2xl", sub: "text-sm", mark: 64, gap: "gap-1" },
};

export interface AryxLogoProps {
  size?: LogoSize;
  variant?: LogoVariant;
  showProduct?: boolean;
  className?: string;
  priority?: boolean;
}

export function AryxLogo({
  size = "md",
  variant = "dark",
  showProduct = true,
  className,
  priority = false,
}: AryxLogoProps) {
  const sizeConfig = SIZE_MAP[size];
  const subColor = variant === "light" ? "text-white/65" : "text-neutral-500 dark:text-zinc-400";

  return (
    <span
      className={cn("inline-flex items-center gap-2.5 leading-none select-none", className)}
      aria-label={ARYX_BRAND.chromeName}
      role="img"
    >
      <Image
        src={ARYX_BRAND.logo.markSrc}
        alt=""
        width={sizeConfig.mark}
        height={sizeConfig.mark}
        className="shrink-0 rounded-lg object-cover ring-1 ring-black/10 dark:ring-white/10"
        priority={priority}
      />
      <span className={cn("flex flex-col min-w-0", sizeConfig.gap)}>
        <span
          aria-hidden
          className={cn(
            "font-semibold uppercase aryx-wordmark",
            sizeConfig.text
          )}
        >
          {ARYX_BRAND.logo.wordmark}
          <span className="text-[0.55em] align-super tracking-normal ml-0.5 font-medium">
            {ARYX_BRAND.logo.trademark}
          </span>
        </span>
        {showProduct && (
          <span
            className={cn(
              "font-medium tracking-[0.18em] uppercase",
              sizeConfig.sub,
              subColor
            )}
          >
            {ARYX_BRAND.productLine}
          </span>
        )}
      </span>
    </span>
  );
}
