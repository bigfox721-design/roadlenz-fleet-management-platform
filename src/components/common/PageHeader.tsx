import type { ReactNode } from "react";
import { BackButton } from "@/components/common/BackButton";

export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  actions,
}: {
  title: string;
  subtitle?: string;
  breadcrumb?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <BackButton />
        <div className="min-w-0">
          {breadcrumb && <p className="text-xs font-medium text-navy-500">{breadcrumb}</p>}
          <h1 className="text-xl font-semibold leading-6 tracking-tight text-navy-900">{title}</h1>
          {subtitle && <p className="text-sm leading-5 font-normal text-navy-600">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
