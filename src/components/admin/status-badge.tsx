import type { BookingStatus } from "@prisma/client";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<BookingStatus, string> = {
  PENDING:
    "border-amber-400/40 bg-amber-100/60 text-amber-900",
  CONFIRMED:
    "border-leaf/40 bg-leaf-light/25 text-leaf-dark",
  CANCELLED:
    "border-red-300/50 bg-red-100/60 text-red-800",
  COMPLETED:
    "border-nude-dark/40 bg-nude/50 text-leather-soft",
  NO_SHOW:
    "border-red-400/50 bg-red-200/60 text-red-900",
};

const STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
  NO_SHOW: "No show",
};

export function StatusBadge({
  status,
  className,
}: {
  status: BookingStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em]",
        STATUS_STYLES[status],
        className
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export default StatusBadge;
