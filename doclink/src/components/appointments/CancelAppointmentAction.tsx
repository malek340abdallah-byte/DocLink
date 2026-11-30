"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CalendarX2 } from "lucide-react";
import type { AppointmentToCancel } from "../../types/appointment";
import { cancelAppointment } from "../../services/appointmentsApi";

type CancelAppointmentActionProps = {
  appointment: AppointmentToCancel;
  onCancelled?: (appointmentId: string) => void;
};

export default function CancelAppointmentAction({ appointment, onCancelled }: CancelAppointmentActionProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancellingRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState("");
  const [cancelled, setCancelled] = useState(false);
  const [isFutureAppointment, setIsFutureAppointment] = useState(false);
  const startsAt = new Date(appointment.startsAt).getTime();
  const eligible = appointment.status === "CONFIRMED" && Number.isFinite(startsAt) && isFutureAppointment;

  useEffect(() => {
    let eligibilityTimer: number | undefined;
    const refreshEligibility = () => {
      const remainingMs = startsAt - Date.now();
      const isUpcoming = Number.isFinite(startsAt) && remainingMs > 0;
      setIsFutureAppointment(isUpcoming);
      if (isUpcoming) {
        eligibilityTimer = window.setTimeout(refreshEligibility, Math.min(remainingMs, 2_147_483_647));
      }
    };
    eligibilityTimer = window.setTimeout(refreshEligibility, 0);
    return () => {
      if (eligibilityTimer !== undefined) window.clearTimeout(eligibilityTimer);
    };
  }, [startsAt]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  if (!eligible && !cancelled) return null;

  async function handleCancel() {
    if (cancellingRef.current || appointment.status !== "CONFIRMED" || !Number.isFinite(startsAt) || startsAt <= Date.now()) return;
    cancellingRef.current = true;
    setIsCancelling(true);
    setError("");
    try {
      const result = await cancelAppointment(appointment.id);
      if (result.id !== appointment.id || result.status !== "CANCELLED") {
        throw new Error("The server did not confirm cancellation for this appointment.");
      }
      setCancelled(true);
      setIsOpen(false);
      onCancelled?.(appointment.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not confirm the cancellation. Please refresh and check the appointment.");
    } finally {
      cancellingRef.current = false;
      setIsCancelling(false);
    }
  }

  if (cancelled) {
    return <p role="status" className="text-sm font-semibold text-primary-dark">Appointment cancelled</p>;
  }

  return (
    <>
      <button type="button" onClick={() => { setError(""); setIsOpen(true); }} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-danger/30 px-4 py-2 text-sm font-semibold text-danger hover:bg-danger/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <CalendarX2 size={17} aria-hidden="true" />Cancel appointment
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="cancel-appointment-title"
        aria-describedby="cancel-appointment-description"
        onCancel={(event) => { if (isCancelling) event.preventDefault(); else setIsOpen(false); }}
        onClose={() => setIsOpen(false)}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-slate-950/40"
      >
        <div className="p-5 sm:p-6">
          <h2 id="cancel-appointment-title" className="text-lg font-bold">Cancel this appointment?</h2>
          <p id="cancel-appointment-description" className="mt-2 text-sm leading-relaxed text-secondary">This will ask the appointment service to cancel your confirmed visit. You can close this dialog to keep the appointment.</p>
          {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm"><AlertCircle size={17} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />{error}</p>}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" disabled={isCancelling} onClick={() => setIsOpen(false)} className="min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60">Keep appointment</button>
            <button type="button" disabled={isCancelling} onClick={handleCancel} className="min-h-11 rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-white hover:bg-danger/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-wait disabled:opacity-60">{isCancelling ? "Cancelling…" : "Confirm cancellation"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
