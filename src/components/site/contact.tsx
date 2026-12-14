"use client";

import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2,
  Check,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
} from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Reveal } from "@/components/site/reveal";
import {
  MailIcon,
  PinIcon,
  MiniLeaf,
} from "@/components/site/icons";
import { LeafSprig } from "@/components/site/leaf-motif";
import { cn } from "@/lib/utils";

type Service = {
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  durationMin: number;
};

type Staff = {
  slug: string;
  name: string;
  bio: string | null;
  color: string | null;
};

type Slot = {
  startAt: string;
  endAt: string;
  label: string;
  dateKey: string;
  available: boolean;
};

type BookingResponse = {
  ok: boolean;
  id?: string;
  status?: string;
  startAt?: string;
  serviceName?: string;
  staffName?: string | null;
  error?: string;
};

const audFormatter = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
});

function formatAUD(cents: number): string {
  return audFormatter.format(cents / 100);
}

function formatTime12(label: string): string {
  const [h, m] = label.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m.toString().padStart(2, "0")} ${ampm}`;
}

function dateKeyFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatLongDate(d: Date): string {
  return new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

/** Format an ISO UTC string as Adelaide local HH:mm (24h). */
function isoToAdelaideLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Adelaide",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

type Step = 1 | 2 | 3 | "done";

const inputClass =
  "w-full rounded-xl border border-leather/25 bg-nude/40 px-4 py-3 text-sm text-leather placeholder:text-leather-soft/50 transition-colors duration-200 focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25";

const disabledDays = [
  { before: new Date() },
  { after: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) },
];

export function Contact() {
  const [step, setStep] = useState<Step>(1);

  // Step 1 — service
  const [services, setServices] = useState<Service[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [selectedServiceSlug, setSelectedServiceSlug] = useState<string | null>(
    null
  );

  // Staff (fetched on mount; the picker is hidden if no staff are set up)
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selectedStaffSlug, setSelectedStaffSlug] = useState<string | null>(
    null
  );

  // Step 2 — date & time
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlotStart, setSelectedSlotStart] = useState<string | null>(
    null
  );

  // Step 3 — details
  const [details, setDetails] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
    marketingConsent: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Confirmation
  const [confirmation, setConfirmation] = useState<{
    serviceName: string;
    staffName: string | null;
    date: Date;
    timeLabel: string;
  } | null>(null);

  // Fetch services on mount
  useEffect(() => {
    let cancelled = false;
    setServicesLoading(true);
    fetch("/api/services")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ok && Array.isArray(data.services)) {
          setServices(data.services);
        } else {
          toast.error("Couldn’t load services.", {
            description: "Please refresh the page in a moment.",
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        toast.error("Couldn’t load services.", {
          description: "Please refresh the page in a moment.",
        });
      })
      .finally(() => {
        if (!cancelled) setServicesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch active staff on mount — used to decide whether to show the picker.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/staff")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ok && Array.isArray(data.staff)) {
          setStaff(data.staff);
        }
      })
      .catch(() => {
        // Non-fatal — the picker simply stays hidden.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Clear the selected slot whenever the service or date changes (but NOT
  // when the staff selection changes — the user keeps their slot across a
  // staff swap, and the slots refetch below will reveal whether it’s still
  // available).
  useEffect(() => {
    setSelectedSlotStart(null);
  }, [selectedServiceSlug, selectedDate]);

  // Fetch slots whenever service, date, or staff changes.
  useEffect(() => {
    if (!selectedServiceSlug || !selectedDate) {
      setSlots(null);
      return;
    }
    let cancelled = false;
    const dateKey = dateKeyFromDate(selectedDate);
    setSlotsLoading(true);
    setSlots(null);
    const params = new URLSearchParams({
      service: selectedServiceSlug,
      date: dateKey,
    });
    if (selectedStaffSlug) params.set("staff", selectedStaffSlug);
    fetch(`/api/slots?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ok && Array.isArray(data.slots)) {
          setSlots(data.slots);
        } else {
          setSlots([]);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedServiceSlug, selectedDate, selectedStaffSlug]);

  const selectedService = useMemo(
    () => services.find((s) => s.slug === selectedServiceSlug) ?? null,
    [services, selectedServiceSlug]
  );

  // The selected slot must still be present in the latest slot list AND
  // available. If a staff change makes it unavailable, this becomes null
  // and we surface a warning prompting the client to pick another time.
  const selectedSlot = useMemo(
    () =>
      slots?.find(
        (s) => s.startAt === selectedSlotStart && s.available
      ) ?? null,
    [slots, selectedSlotStart]
  );

  const selectedStaff = useMemo(
    () => staff.find((s) => s.slug === selectedStaffSlug) ?? null,
    [staff, selectedStaffSlug]
  );

  // Has the user picked a slot that is no longer available with the current
  // staff filter? (Only meaningful once slots have loaded.)
  const slotUnavailable =
    !!selectedSlotStart && !slotsLoading && slots !== null && !selectedSlot;

  function reset() {
    setStep(1);
    setSelectedServiceSlug(null);
    setSelectedStaffSlug(null);
    setSelectedDate(undefined);
    setSlots(null);
    setSelectedSlotStart(null);
    setDetails({
      name: "",
      email: "",
      phone: "",
      message: "",
      marketingConsent: false,
    });
    setErrors({});
    setConfirmation(null);
  }

  function validateDetails(): boolean {
    const next: Record<string, string> = {};
    if (!details.name.trim()) next.name = "Please tell us your name.";
    if (!details.email.trim())
      next.email = "An email lets us confirm your booking.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email))
      next.email = "That email doesn’t look quite right.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService || !selectedSlot || !selectedDate) {
      toast.error("Please pick a service and a time first.");
      return;
    }
    if (!validateDetails()) {
      toast.error("Please check the highlighted fields.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceSlug: selectedService.slug,
          startAt: selectedSlot.startAt,
          staffSlug: selectedStaffSlug,
          name: details.name,
          email: details.email,
          phone: details.phone || undefined,
          message: details.message || undefined,
          marketingConsent: details.marketingConsent,
        }),
      });
      const data: BookingResponse = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setConfirmation({
        serviceName: selectedService.name,
        staffName: selectedStaff?.name ?? null,
        date: selectedDate,
        timeLabel: selectedSlot.label,
      });
      setStep("done");
    } catch (err) {
      toast.error("Couldn’t send your booking request.", {
        description:
          err instanceof Error
            ? `${err.message}. Please email us directly instead.`
            : "Please email us directly instead.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="contact"
      className="relative overflow-hidden bg-cream py-24 sm:py-32"
      aria-labelledby="contact-heading"
    >
      <LeafSprig
        aria-hidden
        className="animate-float-slow pointer-events-none absolute -left-8 top-20 hidden h-56 w-auto text-leaf/12 lg:block"
      />

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <header className="mx-auto max-w-2xl text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-leaf">
              <MiniLeaf className="h-3 w-3" />
              Book a visit
            </span>
          </Reveal>
          <Reveal delay={0.05}>
            <h2
              id="contact-heading"
              className="mt-6 font-serif text-4xl font-medium leading-tight text-leather sm:text-5xl"
            >
              Book your muse moment
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-5 text-base leading-relaxed text-leather-soft">
              Choose a service, pick a time that suits, and tell us a little
              about you. We’ll confirm by email within 24 hours.
            </p>
          </Reveal>
        </header>

        <div className="mt-14 grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
          {/* Booking widget */}
          <Reveal>
            <div className="rounded-3xl border border-nude-dark/50 bg-base p-7 shadow-[0_24px_60px_-30px_rgba(74,42,24,0.35)] sm:p-9">
              <StepIndicator current={step} />

              <AnimatePresence mode="wait">
                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <StepHeader
                      eyebrow="Step one"
                      title="Choose a service"
                      subtitle="Pick the treatment you’re after — we’ll confirm pricing and any detail at your visit."
                    />

                    {servicesLoading ? (
                      <div className="flex items-center justify-center py-16 text-leather-soft">
                        <Loader2 className="mr-2 h-5 w-5 animate-spin text-leaf" />
                        Loading services…
                      </div>
                    ) : services.length === 0 ? (
                      <p className="rounded-xl border border-nude-dark/40 bg-nude/30 px-5 py-8 text-center text-sm text-leather-soft">
                        We couldn’t load the service list. Please email
                        musenailsttp@gmail.com and we’ll book you in directly.
                      </p>
                    ) : (
                      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                        {services.map((s) => {
                          const selected = s.slug === selectedServiceSlug;
                          return (
                            <li key={s.slug}>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedServiceSlug(
                                    selected ? null : s.slug
                                  )
                                }
                                aria-pressed={selected}
                                className={cn(
                                  "group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-nude/30 p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_-22px_rgba(74,42,24,0.45)]",
                                  selected
                                    ? "border-leaf ring-2 ring-leaf/30"
                                    : "border-nude-dark/40 hover:border-leaf/40"
                                )}
                              >
                                <span
                                  aria-hidden
                                  className={cn(
                                    "absolute inset-x-0 top-0 h-1 bg-leaf transition-all duration-300",
                                    selected ? "h-1.5" : "group-hover:h-1.5"
                                  )}
                                />
                                {selected && (
                                  <span
                                    aria-hidden
                                    className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-leaf text-base shadow-sm"
                                  >
                                    <Check
                                      className="h-3.5 w-3.5"
                                      strokeWidth={3}
                                    />
                                  </span>
                                )}
                                <h3 className="font-serif text-lg font-semibold text-leather">
                                  {s.name}
                                </h3>
                                <p className="mt-2 flex-1 text-xs leading-relaxed text-leather-soft">
                                  {s.description}
                                </p>
                                <div className="mt-4 flex items-center justify-between border-t border-nude-dark/40 pt-3">
                                  <span className="flex items-center gap-1 text-[0.7rem] uppercase tracking-[0.18em] text-leather-soft/80">
                                    <Clock className="h-3 w-3" />
                                    {s.durationMin} min
                                  </span>
                                  <span className="font-serif text-lg font-semibold text-leaf-dark">
                                    {formatAUD(s.priceCents)}
                                  </span>
                                </div>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <div className="mt-7 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        disabled={!selectedServiceSlug}
                        className="inline-flex items-center gap-2 rounded-full bg-leaf px-7 py-3 text-sm font-medium text-base shadow-sm transition-all duration-300 hover:bg-leaf-dark hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Continue
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <StepHeader
                      eyebrow="Step two"
                      title="Pick a date & time"
                      subtitle="Choose any day within the next 60 days — we'll show you the available times for that date."
                    />

                    <div className="mt-6 flex justify-center rounded-2xl border border-nude-dark/40 bg-nude/20 p-3">
                      <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(d) => setSelectedDate(d)}
                        disabled={disabledDays}
                        classNames={{
                          today:
                            "bg-nude/60 text-leather font-medium rounded-md data-[selected=true]:rounded-none",
                          month_caption:
                            "font-serif text-base font-semibold text-leather",
                        }}
                      />
                    </div>

                    {/* Slots */}
                    <div className="mt-6">
                      {!selectedDate ? (
                        <p className="rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-4 py-6 text-center text-sm text-leather-soft">
                          Select a date above to see available times.
                        </p>
                      ) : slotsLoading ? (
                        <div className="flex items-center justify-center gap-2 rounded-xl border border-nude-dark/30 bg-nude/10 px-4 py-6 text-sm text-leather-soft">
                          <Loader2 className="h-4 w-4 animate-spin text-leaf" />
                          Checking the daybook…
                        </div>
                      ) : slots && slots.some((slot) => slot.available) ? (
                        <>
                          <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-leather-soft/80">
                            <CalendarDays className="h-3.5 w-3.5" />
                            {formatLongDate(selectedDate)}
                          </div>
                          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {slots.map((slot) => {
                              const selected =
                                slot.startAt === selectedSlotStart;
                              return (
                                <li key={slot.startAt}>
                                  <button
                                    type="button"
                                    disabled={!slot.available}
                                    onClick={() =>
                                      setSelectedSlotStart(
                                        selected ? null : slot.startAt
                                      )
                                    }
                                    aria-pressed={selected}
                                    className={cn(
                                      "h-10 w-full rounded-lg border text-sm font-medium transition-all duration-200",
                                      !slot.available &&
                                        "cursor-not-allowed border-nude-dark/30 bg-nude/20 text-leather-soft/40 line-through",
                                      slot.available &&
                                        !selected &&
                                        "border-leaf/40 bg-base text-leaf-dark hover:border-leaf hover:bg-leaf/10",
                                      slot.available &&
                                        selected &&
                                        "border-leaf bg-leaf text-base shadow-sm"
                                    )}
                                  >
                                    {formatTime12(slot.label)}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      ) : (
                        <p className="rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-4 py-6 text-center text-sm leading-relaxed text-leather-soft">
                          {selectedStaff
                            ? `No times available for ${selectedStaff.name} on ${formatLongDate(selectedDate)}. They may not be rostered that day — try another date or choose “Any available”.`
                            : "No times available on this date. Try another day."}
                        </p>
                      )}
                    </div>

                    <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-between">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-nude-dark/50 bg-base px-6 py-3 text-sm font-medium text-leather-soft transition-all duration-300 hover:border-leaf/40 hover:text-leather"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        disabled={!selectedSlot}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-leaf px-7 py-3 text-sm font-medium text-base shadow-sm transition-all duration-300 hover:bg-leaf-dark hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Continue
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <StepHeader
                      eyebrow="Step three"
                      title="Your details"
                      subtitle="A couple of things so we can confirm your appointment."
                    />

                    {/* Selection summary */}
                    {selectedService && selectedSlotStart && selectedDate && (
                      <div className="mt-5 rounded-xl border border-leaf/30 bg-leaf/8 px-4 py-3 text-sm text-leather">
                        <p className="font-medium text-leather">
                          {selectedService.name}
                        </p>
                        <p className="mt-0.5 text-xs text-leather-soft">
                          {formatLongDate(selectedDate)} at{" "}
                          {formatTime12(isoToAdelaideLabel(selectedSlotStart))}{" "}
                          · {formatAUD(selectedService.priceCents)}
                        </p>
                      </div>
                    )}

                    {/* Staff picker (hidden if no staff are set up) */}
                    {staff.length > 0 && (
                      <div className="mt-6">
                        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
                          Pick a technician
                        </p>
                        <p className="mt-1 text-xs text-leather-soft">
                          Optional — leave it as “Any available” and we’ll match
                          you with the next free nail artist.
                        </p>
                        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                          <li>
                            <StaffOption
                              selected={selectedStaffSlug === null}
                              onClick={() => setSelectedStaffSlug(null)}
                              name="Any available"
                              hint="We’ll match you with the next free technician."
                              swatch={null}
                            />
                          </li>
                          {staff.map((s) => (
                            <li key={s.slug}>
                              <StaffOption
                                selected={selectedStaffSlug === s.slug}
                                onClick={() =>
                                  setSelectedStaffSlug(
                                    selectedStaffSlug === s.slug ? null : s.slug
                                  )
                                }
                                name={s.name}
                                hint={s.bio ?? undefined}
                                swatch={s.color}
                              />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Slot unavailable warning (after a staff swap) */}
                    {slotUnavailable && (
                      <div className="mt-5 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                        <p className="font-medium">
                          The time you picked isn’t available
                          {selectedStaff ? ` with ${selectedStaff.name}` : ""}.
                        </p>
                        <p className="mt-0.5 text-xs text-destructive/80">
                          Please go back and choose another time, or switch to
                          “Any available”.
                        </p>
                      </div>
                    )}

                    <form onSubmit={submitBooking} noValidate className="mt-6">
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field
                          label="Your name"
                          required
                          error={errors.name}
                          htmlFor="booking-name"
                        >
                          <input
                            id="booking-name"
                            type="text"
                            autoComplete="name"
                            value={details.name}
                            onChange={(e) =>
                              setDetails((d) => ({ ...d, name: e.target.value }))
                            }
                            className={inputClass}
                            placeholder="Jane Doe"
                          />
                        </Field>

                        <Field
                          label="Email"
                          required
                          error={errors.email}
                          htmlFor="booking-email"
                        >
                          <input
                            id="booking-email"
                            type="email"
                            autoComplete="email"
                            value={details.email}
                            onChange={(e) =>
                              setDetails((d) => ({
                                ...d,
                                email: e.target.value,
                              }))
                            }
                            className={inputClass}
                            placeholder="you@email.com"
                          />
                        </Field>

                        <Field
                          label="Phone"
                          hint="optional"
                          htmlFor="booking-phone"
                        >
                          <input
                            id="booking-phone"
                            type="tel"
                            autoComplete="tel"
                            value={details.phone}
                            onChange={(e) =>
                              setDetails((d) => ({
                                ...d,
                                phone: e.target.value,
                              }))
                            }
                            className={inputClass}
                            placeholder="04xx xxx xxx"
                          />
                        </Field>

                        <Field
                          label="Message"
                          hint="optional"
                          htmlFor="booking-message"
                          className="sm:col-span-2"
                        >
                          <textarea
                            id="booking-message"
                            rows={4}
                            value={details.message}
                            onChange={(e) =>
                              setDetails((d) => ({
                                ...d,
                                message: e.target.value,
                              }))
                            }
                            className={`${inputClass} resize-none`}
                            placeholder="Inspiration, length, occasion, anything we should know."
                          />
                        </Field>
                      </div>

                      <label
                        htmlFor="marketing-consent"
                        className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-nude-dark/40 bg-nude/20 px-4 py-3"
                      >
                        <input
                          id="marketing-consent"
                          type="checkbox"
                          checked={details.marketingConsent}
                          onChange={(e) =>
                            setDetails((d) => ({
                              ...d,
                              marketingConsent: e.target.checked,
                            }))
                          }
                          className="mt-0.5 h-4 w-4 rounded border-leather/30 text-leaf focus:ring-leaf/40"
                        />
                        <span className="text-xs leading-relaxed text-leather-soft">
                          Yes, send me occasional emails about offers and new
                          services. I can unsubscribe at any time.
                        </span>
                      </label>

                      <p className="mt-4 text-xs leading-relaxed text-leather-soft/70">
                        By requesting an appointment you agree we may reply by
                        email or phone about your booking. We never share your
                        details, in line with the Australian Privacy Act.
                      </p>

                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-between">
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="inline-flex items-center justify-center gap-2 rounded-full border border-nude-dark/50 bg-base px-6 py-3 text-sm font-medium text-leather-soft transition-all duration-300 hover:border-leaf/40 hover:text-leather"
                        >
                          <ArrowLeft className="h-4 w-4" />
                          Back
                        </button>
                        <button
                          type="submit"
                          disabled={submitting || slotUnavailable}
                          className="inline-flex items-center justify-center gap-2 rounded-full bg-leaf px-7 py-3 text-sm font-medium text-base shadow-sm transition-all duration-300 hover:bg-leaf-dark hover:shadow-md disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {submitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Sending
                            </>
                          ) : (
                            "Request booking"
                          )}
                        </button>
                      </div>
                    </form>
                  </motion.div>
                )}

                {step === "done" && confirmation && (
                  <motion.div
                    key="done"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className="py-6 text-center"
                  >
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-leaf text-base shadow-[0_18px_40px_-18px_rgba(74,124,89,0.6)]">
                      <Check className="h-8 w-8" strokeWidth={3} />
                    </div>
                    <h3 className="mt-6 font-serif text-3xl font-medium text-leather">
                      Your request is in
                    </h3>
                    <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-leather-soft">
                      Thank you. We’ll email you within 24 hours to confirm your
                      appointment.
                    </p>

                    <div className="mx-auto mt-6 max-w-md rounded-2xl border border-nude-dark/50 bg-nude/30 p-5 text-left">
                      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-leaf">
                        Summary
                      </p>
                      <dl className="mt-3 space-y-2 text-sm">
                        <div className="flex items-baseline justify-between gap-3">
                          <dt className="text-leather-soft">Service</dt>
                          <dd className="font-medium text-leather">
                            {confirmation.serviceName}
                          </dd>
                        </div>
                        {confirmation.staffName && (
                          <div className="flex items-baseline justify-between gap-3">
                            <dt className="text-leather-soft">Technician</dt>
                            <dd className="font-medium text-leather">
                              {confirmation.staffName}
                            </dd>
                          </div>
                        )}
                        <div className="flex items-baseline justify-between gap-3">
                          <dt className="text-leather-soft">Date</dt>
                          <dd className="font-medium text-leather">
                            {formatLongDate(confirmation.date)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-3">
                          <dt className="text-leather-soft">Time</dt>
                          <dd className="font-medium text-leather">
                            {formatTime12(confirmation.timeLabel)}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <button
                      type="button"
                      onClick={reset}
                      className="mt-7 inline-flex items-center justify-center gap-2 rounded-full border border-leaf/40 bg-base px-7 py-3 text-sm font-medium text-leaf-dark transition-all duration-300 hover:bg-leaf/10"
                    >
                      Book another
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Reveal>

          {/* Contact details */}
          <Reveal delay={0.1}>
            <aside className="flex h-full flex-col gap-5">
              <div className="rounded-3xl border border-nude-dark/50 bg-nude/40 p-7 sm:p-8">
                <h3 className="font-serif text-2xl font-semibold text-leather">
                  Reach the studio
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-leather-soft">
                  Prefer to talk directly? Send an email or drop by during
                  opening hours.
                </p>

                <a
                  href="mailto:musenailsttp@gmail.com"
                  className="group mt-6 flex items-start gap-4 rounded-2xl border border-nude-dark/40 bg-base/60 p-4 transition-colors hover:border-leaf/40 hover:bg-base"
                >
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
                    <MailIcon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.65rem] uppercase tracking-[0.2em] text-leather-soft/70">
                      Email
                    </span>
                    <span className="block truncate font-medium text-leather group-hover:text-leaf-dark">
                      musenailsttp@gmail.com
                    </span>
                  </span>
                </a>

                <div className="mt-3 flex items-start gap-4 rounded-2xl border border-nude-dark/40 bg-base/60 p-4">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
                    <PinIcon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-[0.65rem] uppercase tracking-[0.2em] text-leather-soft/70">
                      Studio
                    </span>
                    <address className="not-italic text-sm leading-relaxed text-leather">
                      Shop 22, Tea Tree Plus (TTP)
                      <br />
                      Modbury, South Australia 5092
                    </address>
                  </span>
                </div>
              </div>

              <div className="rounded-3xl border border-leaf/30 bg-leaf/8 p-7 sm:p-8">
                <h3 className="font-serif text-lg font-semibold text-leather">
                  Online booking is live
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-leather-soft">
                  Online booking is live — pick a time above. We’ll confirm by
                  email within 24 hours.
                </p>
              </div>
            </aside>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function StepIndicator({ current }: { current: Step }) {
  if (current === "done") return null;
  const steps: { id: 1 | 2 | 3; label: string }[] = [
    { id: 1, label: "Service" },
    { id: 2, label: "Date & time" },
    { id: 3, label: "Details" },
  ];
  return (
    <div className="mb-7 flex items-center justify-center gap-2 text-xs">
      {steps.map((s, i) => {
        const isCurrent = current === s.id;
        const isPast =
          (current === 2 && s.id === 1) ||
          (current === 3 && (s.id === 1 || s.id === 2));
        return (
          <div key={s.id} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full border text-[0.7rem] font-semibold transition-colors",
                isCurrent && "border-leaf bg-leaf text-base",
                isPast && "border-leaf/50 bg-leaf/10 text-leaf-dark",
                !isCurrent && !isPast && "border-nude-dark/50 text-leather-soft/60"
              )}
              aria-current={isCurrent ? "step" : undefined}
            >
              {s.id}
            </span>
            <span
              className={cn(
                "hidden font-medium sm:inline",
                isCurrent ? "text-leather" : "text-leather-soft/70"
              )}
            >
              {s.label}
            </span>
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className="mx-1 h-px w-6 bg-nude-dark/40 sm:w-8"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function StepHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div>
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
        {eyebrow}
      </p>
      <h3 className="mt-2 font-serif text-2xl font-semibold text-leather">
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-leather-soft">
        {subtitle}
      </p>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label
          htmlFor={htmlFor}
          className="text-sm font-medium text-leather"
        >
          {label}
          {required && <span className="ml-1 text-leaf">*</span>}
        </label>
        {hint && (
          <span className="text-[0.65rem] uppercase tracking-[0.18em] text-leather-soft/60">
            {hint}
          </span>
        )}
      </div>
      {children}
      {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function StaffOption({
  selected,
  onClick,
  name,
  hint,
  swatch,
}: {
  selected: boolean;
  onClick: () => void;
  name: string;
  hint?: string;
  swatch: string | null;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex h-full w-full flex-col items-start gap-1 rounded-xl border bg-nude/30 p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-20px_rgba(74,42,24,0.45)]",
        selected
          ? "border-leaf ring-2 ring-leaf/30"
          : "border-nude-dark/40 hover:border-leaf/40"
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className="h-3.5 w-3.5 flex-none rounded-full border border-nude-dark/50"
          style={{ backgroundColor: swatch ?? "transparent" }}
          aria-hidden
        />
        <span className="text-sm font-medium text-leather">{name}</span>
        {selected && (
          <Check className="h-3.5 w-3.5 text-leaf" strokeWidth={3} />
        )}
      </span>
      {hint && (
        <span className="text-xs leading-relaxed text-leather-soft">
          {hint}
        </span>
      )}
    </button>
  );
}

export default Contact;
