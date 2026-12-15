import type { ReactNode } from "react";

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
      <div className="min-w-0">
        {breadcrumb && <p className="text-xs font-medium text-navy-500">{breadcrumb}</p>}
        <h1 className="text-2xl font-semibold leading-8 tracking-tight text-navy-900">{title}</h1>
        {subtitle && <p className="text-sm leading-5 text-navy-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
