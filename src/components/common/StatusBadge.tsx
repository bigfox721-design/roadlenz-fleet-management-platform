import type { AlarmPriority, VehicleStatus } from "@/types/fleet";
import { PRIORITY_META, STATUS_META } from "@/lib/status";
import { cn } from "@/utils/cn";

export function StatusBadge({ status, className }: { status: VehicleStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border px-1.5 text-[11px] font-medium",
        meta.badge,
        className
      )}
    >
      <span className={cn("size-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export function StatusDot({ status, className }: { status: VehicleStatus; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", STATUS_META[status].dot, className)} />;
}

export function PriorityBadge({ priority }: { priority: AlarmPriority }) {
  return (
    <span className={cn("inline-flex h-5 items-center rounded-sm border px-1.5 text-[11px] font-medium", PRIORITY_META[priority])}>
      {priority}
    </span>
  );
}
