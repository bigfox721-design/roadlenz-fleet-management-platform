import type { ReactNode } from "react";
import { BackButton } from "@/components/common/BackButton";

export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  actions,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  breadcrumb?: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-wrap items-end justify-between ${compact ? "gap-2" : "gap-3"}`}>
      <div className={`flex min-w-0 items-center ${compact ? "gap-1.5" : "gap-2"}`}>
        <BackButton />
        <div className="min-w-0">
          {breadcrumb && <p className={`font-medium text-navy-500 ${compact ? "text-[11px] leading-4" : "text-xs"}`}>{breadcrumb}</p>}
          <h1 className={`font-semibold tracking-tight text-navy-900 ${compact ? "text-base leading-5" : "text-lg leading-6"}`}>{title}</h1>
          {subtitle && <p className={`font-normal text-navy-600 ${compact ? "text-xs leading-4" : "text-[13px] leading-5"}`}>{subtitle}</p>}
        </div>
      </div>
      {actions && <div className={`flex flex-wrap items-center ${compact ? "gap-1.5" : "gap-2"}`}>{actions}</div>}
    </div>
  );
}
