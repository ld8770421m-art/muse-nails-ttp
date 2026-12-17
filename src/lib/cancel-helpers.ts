/**
 * Shared cancellation-page state logic.
 * Pure helper — no imports from server-only modules.
 */

export type BookingLike = {
  status: string;
  startAt: Date;
} | null;

export type CancelState =
  | "not-found"
  | "already-cancelled"
  | "completed"
  | "past"
  | "cancellable";

export function getBookingState(booking: BookingLike): CancelState {
  if (!booking) return "not-found";
  if (booking.status === "CANCELLED") return "already-cancelled";
  if (booking.status === "COMPLETED" || booking.status === "NO_SHOW") {
    return "completed";
  }
  if (booking.startAt.getTime() < Date.now()) return "past";
  return "cancellable";
}
