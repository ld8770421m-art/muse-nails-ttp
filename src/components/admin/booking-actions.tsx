"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  MoreHorizontal,
  Check,
  X,
  CheckCheck,
  UserX,
  Trash2,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { BookingStatus } from "@prisma/client";

type Action =
  | "CONFIRMED"
  | "CANCELLED"
  | "COMPLETED"
  | "NO_SHOW"
  | "DELETE";

const ACTION_LABELS: Record<Exclude<Action, "DELETE">, string> = {
  CONFIRMED: "Confirm",
  CANCELLED: "Cancel",
  COMPLETED: "Mark completed",
  NO_SHOW: "Mark no-show",
};

export function BookingActions({
  bookingId,
  currentStatus,
}: {
  bookingId: string;
  currentStatus: BookingStatus;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  async function runAction(action: Action) {
    setOpen(false);
    if (action === "DELETE") {
      if (!window.confirm("Delete this booking permanently? This can’t be undone.")) {
        return;
      }
    }

    startTransition(async () => {
      try {
        const res =
          action === "DELETE"
            ? await fetch(`/api/booking/${bookingId}`, { method: "DELETE" })
            : await fetch(`/api/booking/${bookingId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: action }),
              });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            (data && typeof data === "object" && "error" in data
              ? String((data as { error?: unknown }).error)
              : null) || `Request failed (${res.status})`
          );
        }

        toast.success(
          action === "DELETE"
            ? "Booking deleted."
            : `Booking ${ACTION_LABELS[action as Exclude<Action, "DELETE">].toLowerCase()}.`
        );
        router.refresh();
      } catch (err) {
        toast.error("Couldn’t update the booking.", {
          description:
            err instanceof Error
              ? err.message
              : "Please try again in a moment.",
        });
      }
    });
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-nude-dark/40 bg-base text-leather-soft transition-colors hover:bg-nude/40 hover:text-leather disabled:cursor-not-allowed disabled:opacity-60"
        disabled={pending}
        aria-label="Booking actions"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <MoreHorizontal className="h-4 w-4" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel>Status</DropdownMenuLabel>
        <DropdownMenuItem
          onClick={() => runAction("CONFIRMED")}
          disabled={currentStatus === "CONFIRMED"}
        >
          <Check className="h-4 w-4" />
          Confirm
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => runAction("CANCELLED")}
          disabled={currentStatus === "CANCELLED"}
        >
          <X className="h-4 w-4" />
          Cancel
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => runAction("COMPLETED")}
          disabled={currentStatus === "COMPLETED"}
        >
          <CheckCheck className="h-4 w-4" />
          Mark completed
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => runAction("NO_SHOW")}
          disabled={currentStatus === "NO_SHOW"}
        >
          <UserX className="h-4 w-4" />
          Mark no-show
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => runAction("DELETE")}
          variant="destructive"
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default BookingActions;
