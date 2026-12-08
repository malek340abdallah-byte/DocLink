
"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import styles from "./clinic/clinic.module.css";

type ManagedDoctor = {
  assignmentId: string;
  doctorId: string;
  fullName: string;
  specialty: string;
};

type ManagedClinic = {
  clinicId: string;
  clinicName: string;
  timezone: string;
  doctors: ManagedDoctor[];
};

type AvailabilityRule = {
  id: string;
  weekday: number;
  startTime: string;
  endTime: string;
  effectiveFrom: string | null;
  effectiveUntil: string | null;
};
type Appointment = {
  id: string;
clinicId: string;
patientName: string;
  doctorName: string;
  date: string;
  startTime: string;
  endTime: string;
  status:
    | "CONFIRMED"
    | "CHECKED_IN"
    | "COMPLETED"
    | "CANCELLED"
    | "NO_SHOW";
};
const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const INITIAL_DISPLAYED_MONTH = new Date(2026, 10, 1);
const INITIAL_SELECTED_DATE = new Date(2026, 10, 20);
export default function ClinicDashboard() {
  const isClient = useSyncExternalStore(
  subscribe,
  getClientSnapshot,
  getServerSnapshot
);

const currentDate = useMemo(
  () => (isClient ? new Date() : null),
  [isClient]
);

const [displayedMonthState, setDisplayedMonth] =
  useState<Date | null>(null);

const displayedMonth =
  displayedMonthState ??
  (currentDate
    ? new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
    : INITIAL_DISPLAYED_MONTH);

const [selectedDateState, setSelectedDate] =
  useState<Date | null>(null);

const selectedDate =
  selectedDateState ?? currentDate ?? INITIAL_SELECTED_DATE;

const [appointments, setAppointments] = useState<Appointment[]>([]);
const [appointmentsLoading, setAppointmentsLoading] = useState(true);
const [appointmentsError, setAppointmentsError] = useState<string | null>(null);
const [updatingAppointmentId, setUpdatingAppointmentId] = useState<string | null>(null);
const [appointmentActionError, setAppointmentActionError] = useState<string | null>(null);
const [appointmentView, setAppointmentView] = useState<
  "upcoming" | "confirmed" | "canceled" | "checked-in"
>("upcoming");
const [appointmentSearch, setAppointmentSearch] = useState("");
const [appointmentDateFilter, setAppointmentDateFilter] = useState("");

const [appointmentStatusFilter, setAppointmentStatusFilter] =
  useState<"ALL" | Appointment["status"]>("ALL");

const [appointmentDoctorFilter, setAppointmentDoctorFilter] =
  useState("ALL");
  // Weekly schedule management
const [scheduleClinics, setScheduleClinics] =
  useState<ManagedClinic[]>([]);

const [selectedClinicId, setSelectedClinicId] =
  useState("");

const [selectedDoctorId, setSelectedDoctorId] =
  useState("");

const [availabilityRules, setAvailabilityRules] =
  useState<AvailabilityRule[]>([]);
  type AvailableSlot = {
  startTime: string;
  endTime: string;
  startsAt: string;
  endsAt: string;
  status: "AVAILABLE" | "BOOKED" | "UNAVAILABLE";
};

const [availableSlots, setAvailableSlots] =
  useState<AvailableSlot[]>([]);

const [slotsLoading, setSlotsLoading] =
  useState(false);

const [slotsError, setSlotsError] =
  useState<string | null>(null);

const [scheduleLoading, setScheduleLoading] =
  useState(true);

const [rulesLoading, setRulesLoading] =
  useState(false);

const [scheduleError, setScheduleError] =
  useState<string | null>(null);

const [scheduleSaving, setScheduleSaving] =
  useState(false);

const [showScheduleForm, setShowScheduleForm] =
  useState(false);

const [editingRuleId, setEditingRuleId] =
  useState<string | null>(null);

const [scheduleWeekday, setScheduleWeekday] =
  useState("1");

const [scheduleStartTime, setScheduleStartTime] =
  useState("");

const [scheduleEndTime, setScheduleEndTime] =
  useState("");

const [scheduleEffectiveFrom, setScheduleEffectiveFrom] =
  useState("");

const [scheduleEffectiveUntil, setScheduleEffectiveUntil] =
  useState("");

const [menuOpen, setMenuOpen] = useState(false);
const loadAppointments = useCallback(
  async (signal?: AbortSignal) => {
    try {


      const response = await fetch("/api/clinics/me/appointments", {
        method: "GET",
        cache: "no-store",
        signal,
      });

      const result: {
        appointments?: Appointment[];
        error?: string;
      } = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || `Failed to load appointments (${response.status})`
        );
      }

      if (!Array.isArray(result.appointments)) {
        throw new Error("Invalid appointments response from server.");
      }

      if (!signal?.aborted) {
        setAppointments(result.appointments);
        setAppointmentsError(null);
      }
    } catch (error) {
      if (!signal?.aborted) {
        setAppointmentsError(
          error instanceof Error
            ? error.message
            : "Unable to load appointments."
        );
      }
    } finally {
      if (!signal?.aborted) {
        setAppointmentsLoading(false);
      }
    }
  },
  []
);

useEffect(() => {
  const controller = new AbortController();

  Promise.resolve().then(() => {
    if (!controller.signal.aborted) {
      void loadAppointments(controller.signal);
    }
  });

  return () => {
    controller.abort();
  };
}, [loadAppointments]);
useEffect(() => {
  let isActive = true;

  async function loadScheduleClinics() {
    try {
      const response = await fetch("/api/clinics/me/doctors", {
        method: "GET",
        cache: "no-store",
      });

      const result: {
        clinics?: ManagedClinic[];
        error?: string;
      } = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to load clinics."
        );
      }

      if (!Array.isArray(result.clinics)) {
        throw new Error("Invalid clinics response.");
      }

      if (!isActive) return;

      setScheduleClinics(result.clinics);

      if (result.clinics.length === 0) {
        setScheduleError(
          "No clinics with schedule-management access were found."
        );
        return;
      }

      // Select the first clinic that has an active doctor.
      const firstClinic =
        result.clinics.find(
          (clinic) => clinic.doctors.length > 0
        ) || result.clinics[0];

      setSelectedClinicId(firstClinic.clinicId);

      if (firstClinic.doctors.length > 0) {
        setSelectedDoctorId(firstClinic.doctors[0].doctorId);
        setScheduleError(null);
      } else {
        setScheduleError(
          "No active doctors were found in your clinics."
        );
      }
    } catch (error) {
      if (isActive) {
        setScheduleError(
          error instanceof Error
            ? error.message
            : "Unable to load clinics."
        );
      }
    } finally {
      if (isActive) {
        setScheduleLoading(false);
      }
    }
  }

  void loadScheduleClinics();

  return () => {
    isActive = false;
  };
}, []);

useEffect(() => {
  if (!selectedClinicId || !selectedDoctorId) {
    return;
  }

  let isActive = true;

  async function loadAvailabilityRules() {
    try {
      setRulesLoading(true);
      setScheduleError(null);

      const response = await fetch(
        `/api/clinics/${selectedClinicId}/doctors/${selectedDoctorId}/availability-rules`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const result: {
        rules?: AvailabilityRule[];
        error?: string;
      } = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to load working hours."
        );
      }

      if (!Array.isArray(result.rules)) {
        throw new Error("Invalid working-hours response.");
      }

      if (isActive) {
        setAvailabilityRules(result.rules);
      }
    } catch (error) {
      if (isActive) {
        setScheduleError(
          error instanceof Error
            ? error.message
            : "Unable to load working hours."
        );
      }
    } finally {
      if (isActive) {
        setRulesLoading(false);
      }
    }
  }

  void loadAvailabilityRules();

  return () => {
    isActive = false;
  };
}, [selectedClinicId, selectedDoctorId]);


useEffect(() => {
  const controller = new AbortController();

  async function loadAvailableSlots(signal: AbortSignal) {
    if (!selectedClinicId || !selectedDoctorId) {
      setAvailableSlots([]);
      setSlotsLoading(false);
      setSlotsError(null);
      return;
    }

    setSlotsLoading(true);
    setSlotsError(null);

    try {
      const date = [
        selectedDate.getFullYear(),
        String(selectedDate.getMonth() + 1).padStart(2, "0"),
        String(selectedDate.getDate()).padStart(2, "0"),
      ].join("-");

      const response = await fetch(
        `/api/clinics/${selectedClinicId}/doctors/${selectedDoctorId}/available-slots?date=${date}`,
        {
          cache: "no-store",
          signal: signal,
        }
      );

      const result: {
        slots?: AvailableSlot[];
        error?: string;
      } = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to load available slots."
        );
      }

      if (!Array.isArray(result.slots)) {
        throw new Error("Invalid available-slots response.");
      }

      setAvailableSlots(result.slots);
    } catch (error) {
      if (signal.aborted) return;

      setAvailableSlots([]);
      setSlotsError(
        error instanceof Error
          ? error.message
          : "Unable to load available slots."
      );
    } finally {
      if (!signal.aborted) {
  setSlotsLoading(false);
}
    }
  }

  void Promise.resolve().then(() => {
    if (!controller.signal.aborted) {
      void loadAvailableSlots(controller.signal);
    }
  });

  return () => controller.abort();
}, [selectedClinicId, selectedDoctorId, selectedDate]);




function resetScheduleForm() {
  setShowScheduleForm(false);
  setEditingRuleId(null);
  setScheduleWeekday("1");
  setScheduleStartTime("");
  setScheduleEndTime("");
  setScheduleEffectiveFrom("");
  setScheduleEffectiveUntil("");
}

async function saveScheduleRule() {
  console.log("SAVE BUTTON CLICKED");
  console.log({
  selectedClinicId,
  selectedDoctorId,
  scheduleWeekday,
  scheduleStartTime,
  scheduleEndTime,
});
  if (!selectedClinicId || !selectedDoctorId) {
    setScheduleError("Please select a clinic and doctor.");
    return;
  }

  if (!scheduleStartTime || !scheduleEndTime) {
    setScheduleError("Please enter the working hours.");
    return;
  }

  if (scheduleStartTime >= scheduleEndTime) {
    setScheduleError("End time must be after start time.");
    return;
  }

  const baseUrl =
    `/api/clinics/${selectedClinicId}/doctors/${selectedDoctorId}/availability-rules`;

  try {
    setScheduleSaving(true);
    setScheduleError(null);

    const response = await fetch(
      editingRuleId ? `${baseUrl}/${editingRuleId}` : baseUrl,
      {
        method: editingRuleId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          weekday: Number(scheduleWeekday),
          startTime: scheduleStartTime,
          endTime: scheduleEndTime,
          effectiveFrom: scheduleEffectiveFrom || null,
          effectiveUntil: scheduleEffectiveUntil || null,
        }),
      }
    );

    const result: { error?: string } = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to save working hours.");
    }

    // Reload the rules so the dashboard displays the latest data.
    const refreshResponse = await fetch(baseUrl, {
      cache: "no-store",
    });

    const refreshed: {
      rules?: AvailabilityRule[];
      error?: string;
    } = await refreshResponse.json();

    if (!refreshResponse.ok || !Array.isArray(refreshed.rules)) {
      throw new Error(
        refreshed.error || "Working hours were saved, but refreshing failed."
      );
    }

    setAvailabilityRules(refreshed.rules);
    resetScheduleForm();
  } catch (error) {
    setScheduleError(
      error instanceof Error
        ? error.message
        : "Unable to save working hours."
    );
  } finally {
    setScheduleSaving(false);
  }
}

async function deleteScheduleRule(ruleId: string) {
  const confirmed = window.confirm(
    "Are you sure you want to delete these working hours?"
  );

  if (!confirmed) return;

  const url =
    `/api/clinics/${selectedClinicId}/doctors/${selectedDoctorId}/availability-rules/${ruleId}`;

  try {
    setScheduleSaving(true);
    setScheduleError(null);

    const response = await fetch(url, {
      method: "DELETE",
    });

    const result: { error?: string } = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to delete working hours.");
    }

    setAvailabilityRules((previous) =>
      previous.filter((rule) => rule.id !== ruleId)
    );

    if (editingRuleId === ruleId) {
      resetScheduleForm();
    }
  } catch (error) {
    setScheduleError(
      error instanceof Error
        ? error.message
        : "Unable to delete working hours."
    );
  } finally {
    setScheduleSaving(false);
  }
}



const appointmentDoctors = Array.from(
  new Set(appointments.map((appointment) => appointment.doctorName))
).sort();

// Add the new function here.
async function updateAppointmentStatus(
  appointment: Appointment,
  newStatus: "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "NO_SHOW"
) {
  setUpdatingAppointmentId(appointment.id);
  setAppointmentActionError(null);

  try {
    const response = await fetch(
      `/api/clinics/${appointment.clinicId}/appointments/${appointment.id}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      }
    );

    const result: {
  appointment?: {
    id: string;
    status: Appointment["status"];
  };
  error?: string;
} = await response.json();

if (!response.ok) {
  throw new Error(result.error || "Failed to update appointment.");
}

if (!result.appointment || result.appointment.id !== appointment.id) {
  throw new Error("Invalid appointment update response.");
}

await loadAppointments();
  } catch (error) {
    setAppointmentActionError(
      error instanceof Error ? error.message : "Something went wrong."
    );
  } finally {
    setUpdatingAppointmentId(null);
  }
}

// Your existing filtering code stays here.

const filteredAppointments = appointments.filter((appointment) => {
  // Search by patient or doctor name.
  const matchesSearch =
    appointment.patientName
      .toLowerCase()
      .includes(appointmentSearch.toLowerCase()) ||
    appointment.doctorName
      .toLowerCase()
      .includes(appointmentSearch.toLowerCase());

  // Filter by appointment date.
  const matchesDate =
    !appointmentDateFilter ||
    appointment.date === appointmentDateFilter;

  // Filter by appointment status.
  const matchesStatus =
    appointmentStatusFilter === "ALL" ||
    appointment.status === appointmentStatusFilter;

  // Filter by doctor.
  const matchesDoctor =
    appointmentDoctorFilter === "ALL" ||
    appointment.doctorName === appointmentDoctorFilter;

  if (
    !matchesSearch ||
    !matchesDate ||
    !matchesStatus ||
    !matchesDoctor
  ) {
    return false;
  }
    // When a specific status is selected, let the status filter take priority.
  if (appointmentStatusFilter !== "ALL") {
    return true;
  }

  // Keep the existing appointment tabs.
  if (appointmentView === "confirmed") {
    return appointment.status === "CONFIRMED";
  }
  if (appointmentView === "checked-in") {
  return appointment.status === "CHECKED_IN";
}


  if (appointmentView === "canceled") {
    return appointment.status === "CANCELLED";
  }

  // Upcoming appointments.
  const appointmentDate = new Date(
    `${appointment.date}T${appointment.startTime}`
  );

  return (
    currentDate !== null &&
    appointmentDate >= currentDate &&
    (appointment.status === "CONFIRMED" ||
      appointment.status === "CHECKED_IN")
  );
});

const upcomingCount = appointments.filter((appointment) => {
  const appointmentDate = new Date(
    `${appointment.date}T${appointment.startTime}`
  );

  return (
    currentDate !== null &&
    appointmentDate >= currentDate &&
    (appointment.status === "CONFIRMED" ||
      appointment.status === "CHECKED_IN")
  );
}).length;

const confirmedCount = appointments.filter(
  (appointment) => appointment.status === "CONFIRMED"
).length;

const canceledCount = appointments.filter(
  (appointment) => appointment.status === "CANCELLED"
).length;
  const year = displayedMonth.getFullYear();
  const month = displayedMonth.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const days = Array.from(
    { length: daysInMonth },
    (_, index) => index + 1
  );

  function previousMonth() {
    setDisplayedMonth(new Date(year, month - 1, 1));
  }

  function nextMonth() {
    setDisplayedMonth(new Date(year, month + 1, 1));
  }

  function isSelectedDay(day: number) {
    return (
      selectedDate.getFullYear() === year &&
      selectedDate.getMonth() === month &&
      selectedDate.getDate() === day
    );
  }

  return (
    <div className={styles.dashboard}>

      {/* Sidebar */}
      <aside
       className={`${styles.sidebar} ${
        menuOpen ? styles.sidebarOpen : ""
        }`}
>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>+</span>
          DocLink
        </div>

        <p className={styles.menuLabel}>MENU</p>

        <Link
  href="/"
  className={`${styles.navLink} ${styles.activeLink}`}
>
  Dashboard
</Link>

        <a href="#" className={styles.navLink}>
          Appointments
        </a>

        <a href="#" className={styles.navLink}>
          Availability
        </a>

        <a href="#" className={styles.navLink}>
          Clinic Admin
        </a>
      </aside>

      {/* Main Content */}
      <main className={styles.main}>
        <button
          className={styles.menuButton}
           onClick={() => setMenuOpen(!menuOpen)}
           aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
>
  ☰
</button>

        {/* Header */}
        <header className={styles.header}>
          <div>
            <h1>Clinic Dashboard</h1>
            <p className={styles.subtitle}>
              Manage your clinic appointments and availability.
            </p>
          </div>

          <button className={styles.addButton}>
            + Add Appointment Slot
          </button>
        </header>

        {/* Statistics */}

<section className={styles.stats}>
  <div className={styles.statCard}>
    <p>Total Time Slots</p>
    <h2>{availableSlots.length}</h2>
  </div>

  <div className={styles.statCard}>
    <p>Booked Appointments</p>
    <h2>
      {availableSlots.filter(
        (slot) => slot.status === "BOOKED"
      ).length}
    </h2>
  </div>

  <div className={styles.statCard}>
    <p>Available Slots</p>
    <h2>
      {availableSlots.filter(
        (slot) => slot.status === "AVAILABLE"
      ).length}
    </h2>
  </div>
</section>


        {/* Calendar */}
        <section className={styles.calendarSection}>

          <div className={styles.calendarHeader}>
            <h2>Appointment Calendar</h2>

            <div className={styles.monthNavigation}>
              <button onClick={previousMonth}>
                ‹
              </button>

              <span>
                {displayedMonth.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </span>

              <button onClick={nextMonth}>
                ›
              </button>
            </div>
          </div>

          <div className={styles.calendarGrid}>

            {/* Weekday names */}
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
              (day) => (
                <div key={day} className={styles.weekday}>
                  {day}
                </div>
              )
            )}

            {/* Empty spaces before the first day */}
            {Array.from({ length: firstDay }, (_, index) => (
              <div
                key={`empty-${index}`}
                className={styles.emptyDay}
              />
            ))}

            {/* Calendar dates */}
            {days.map((day) => (
              <button
                key={day}
                className={
                  isSelectedDay(day)
                    ? `${styles.calendarDay} ${styles.selectedDay}`
                    : styles.calendarDay
                }
                onClick={() =>
                  setSelectedDate(new Date(year, month, day))
                }
              >
                {day}
              </button>
            ))}

          </div>

        </section>

        {/* Slot Management */}

{/* Doctor Schedule Management */}
<section className={styles.slotManagement}>
  <div className={styles.slotHeader}>
    <div>
      <h2>Doctor Schedule Management</h2>
      <p>Manage doctors&apos; weekly working hours and availability.</p>
    </div>

    <button
      className={styles.addButton}
      disabled={!selectedDoctorId || scheduleLoading}
      onClick={() => {
        setEditingRuleId(null);
        setScheduleWeekday("1");
        setScheduleStartTime("");
        setScheduleEndTime("");
        setScheduleEffectiveFrom("");
        setScheduleEffectiveUntil("");
        setShowScheduleForm(true);
      }}
    >
      + Add Working Hours
    </button>
  </div>

  {/* Clinic and Doctor Selection */}
  {scheduleLoading ? (
    <p>Loading clinics and doctors...</p>
  ) : (
    <div className={styles.appointmentFilters}>
      <div className={styles.filterGroup}>
        <label htmlFor="scheduleClinic">Select Clinic</label>
        <select
          id="scheduleClinic"
          value={selectedClinicId}
          onChange={(e) => {
            const clinic = scheduleClinics.find(
              (item) => item.clinicId === e.target.value
            );

            setSelectedClinicId(e.target.value);
            setSelectedDoctorId(
              clinic?.doctors[0]?.doctorId || ""
            );
            setAvailabilityRules([]);
            setRulesLoading(false);
            setScheduleError(null);
            resetScheduleForm();
          }}
        >
          {scheduleClinics.map((clinic) => (
            <option key={clinic.clinicId} value={clinic.clinicId}>
              {clinic.clinicName}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.filterGroup}>
        <label htmlFor="scheduleDoctor">Select Doctor</label>
        <select
          id="scheduleDoctor"
          value={selectedDoctorId}
          onChange={(e) => {
            setSelectedDoctorId(e.target.value);
            setAvailabilityRules([]);
            setRulesLoading(false);
            setScheduleError(null);
            resetScheduleForm();
          }}
        >
          {scheduleClinics
            .find((clinic) => clinic.clinicId === selectedClinicId)
            ?.doctors.map((doctor) => (
              <option key={doctor.doctorId} value={doctor.doctorId}>
                {doctor.fullName} - {doctor.specialty}
              </option>
            ))}
        </select>
      </div>
    </div>
  )}

  {/* Error Message */}
  {scheduleError && (
    <p className={styles.scheduleError} role="alert">
      {scheduleError}
    </p>
  )}

  {/* Add or Edit Working Hours Form */}
  {selectedDoctorId && showScheduleForm && (
    <div className={styles.slotForm}>
      <h3>
        {editingRuleId ? "Edit Working Hours" : "Add Working Hours"}
      </h3>

      <label htmlFor="scheduleWeekday">Weekday</label>
      <select
        id="scheduleWeekday"
        value={scheduleWeekday}
        onChange={(e) => setScheduleWeekday(e.target.value)}
      >
        <option value="0">Sunday</option>
        <option value="1">Monday</option>
        <option value="2">Tuesday</option>
        <option value="3">Wednesday</option>
        <option value="4">Thursday</option>
        <option value="5">Friday</option>
        <option value="6">Saturday</option>
      </select>

      <label htmlFor="scheduleStartTime">Start Time</label>
      <input
        id="scheduleStartTime"
        type="time"
        value={scheduleStartTime}
        onChange={(e) => setScheduleStartTime(e.target.value)}
      />

      <label htmlFor="scheduleEndTime">End Time</label>
      <input
        id="scheduleEndTime"
        type="time"
        value={scheduleEndTime}
        onChange={(e) => setScheduleEndTime(e.target.value)}
      />

      <label htmlFor="scheduleEffectiveFrom">
        Effective From (Optional)
      </label>
      <input
        id="scheduleEffectiveFrom"
        type="date"
        value={scheduleEffectiveFrom}
        onChange={(e) => setScheduleEffectiveFrom(e.target.value)}
      />

      <label htmlFor="scheduleEffectiveUntil">
        Effective Until (Optional)
      </label>
      <input
        id="scheduleEffectiveUntil"
        type="date"
        value={scheduleEffectiveUntil}
        onChange={(e) => setScheduleEffectiveUntil(e.target.value)}
      />

      <div className={styles.formButtons}>
        <button
          className={styles.addButton}
          onClick={() => void saveScheduleRule()}
          disabled={scheduleSaving}
        >
          {scheduleSaving ? "Saving..." : "Save Working Hours"}
        </button>

        <button
          className={styles.cancelButton}
          onClick={resetScheduleForm}
          disabled={scheduleSaving}
        >
          Cancel
        </button>
      </div>
    </div>
  )}

  {/* Weekly Schedule List */}
  {selectedDoctorId && (
    <div className={styles.slotList}>
      {rulesLoading ? (
        <p>Loading working hours...</p>
      ) : availabilityRules.length === 0 ? (
        <p>No weekly working hours configured for this doctor.</p>
      ) : (
        ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(
          (day, weekday) => {
            const dayRules = availabilityRules.filter(
              (rule) => rule.weekday === weekday
            );

            return (
              <div key={weekday} className={styles.slotItem}>
                <div className={styles.slotInfo}>
                  <strong>{day}</strong>

                  {dayRules.length > 0 ? (
                    dayRules.map((rule) => (
                      <div key={rule.id}>
                        <span>
                          {rule.startTime} - {rule.endTime}
                        </span>

                        <span>
                          {rule.effectiveFrom || "No start date"}
                          {" - "}
                          {rule.effectiveUntil || "No end date"}
                        </span>

                        <div className={styles.formButtons}>
                          <button
                            className={styles.addButton}
                            disabled={scheduleSaving}
                            onClick={() => {
                              setEditingRuleId(rule.id);
                              setScheduleWeekday(String(rule.weekday));
                              setScheduleStartTime(rule.startTime);
                              setScheduleEndTime(rule.endTime);
                              setScheduleEffectiveFrom(
                                rule.effectiveFrom || ""
                              );
                              setScheduleEffectiveUntil(
                                rule.effectiveUntil || ""
                              );
                              setShowScheduleForm(true);
                            }}
                          >
                            Edit
                          </button>

                          <button
                            className={styles.deleteButton}
                            disabled={scheduleSaving}
                            onClick={() =>
                              void deleteScheduleRule(rule.id)
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <span>No working hours</span>
                  )}
                </div>
              </div>
            );
          }
        )
      )}
    </div>
  )}

  {/* Available Time Slots */}
  {selectedDoctorId && (
    <div className={styles.slotList}>
      <h3>
        Available Time Slots —{" "}
        {selectedDate.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })}
      </h3>

      {slotsLoading ? (
        <p>Loading available slots...</p>
      ) : slotsError ? (
        <p className={styles.scheduleError} role="alert">
          {slotsError}
        </p>
      ) : availableSlots.length === 0 ? (
        <p>No time slots found for this date.</p>
      ) : (
        availableSlots.map((slot) => (
          <div key={slot.startsAt} className={styles.slotItem}>
            <div className={styles.slotInfo}>
              <strong>
                {slot.startTime} - {slot.endTime}
              </strong>
              <span>
                {slot.status === "AVAILABLE"
                  ? "Available"
                  : slot.status === "BOOKED"
                    ? "Booked"
                    : "Unavailable"}
              </span>
            </div>
          </div>
        ))
      )}
    </div>
  )}


  {!scheduleLoading &&
    scheduleClinics.length === 0 &&
    !scheduleError && (
      <p>No clinics with schedule-management access found.</p>
    )}
</section>


{/* Appointment Management */}
<section className={styles.appointmentManagement}>
  <div className={styles.appointmentHeader}>
    <div>
      <h2>Appointment Management</h2>
      <p>View and manage your clinic appointments.</p>
    </div>
  </div>
  {/* Appointment Search */}
<div className={styles.appointmentSearch}>
  <input
    type="text"
    placeholder="Search by patient or doctor name..."
    value={appointmentSearch}
    onChange={(e) => setAppointmentSearch(e.target.value)}
  />
</div>

{/* Appointment Filters */}
<div className={styles.appointmentFilters}>

  {/* Date Filter */}
  <div className={styles.filterGroup}>
    <label htmlFor="appointmentDate">Date</label>
    <input
      id="appointmentDate"
      type="date"
      value={appointmentDateFilter}
      onChange={(e) => setAppointmentDateFilter(e.target.value)}
    />
  </div>

  {/* Status Filter */}
  <div className={styles.filterGroup}>
    <label htmlFor="appointmentStatus">Status</label>
    <select
      id="appointmentStatus"
      value={appointmentStatusFilter}
      onChange={(e) =>
        setAppointmentStatusFilter(
          e.target.value as "ALL" | Appointment["status"]
        )
      }
    >
      <option value="ALL">All statuses</option>
      <option value="CONFIRMED">Confirmed</option>
      <option value="CHECKED_IN">Checked in</option>
      <option value="COMPLETED">Completed</option>
      <option value="CANCELLED">Canceled</option>
      <option value="NO_SHOW">No-show</option>
    </select>
  </div>

  {/* Doctor Filter */}
  <div className={styles.filterGroup}>
    <label htmlFor="appointmentDoctor">Doctor</label>
    <select
      id="appointmentDoctor"
      value={appointmentDoctorFilter}
      onChange={(e) => setAppointmentDoctorFilter(e.target.value)}
    >
      <option value="ALL">All doctors</option>
      {appointmentDoctors.map((doctor) => (
        <option key={doctor} value={doctor}>
          {doctor}
        </option>
      ))}
    </select>
  </div>

  {/* Clear Filters */}
  <button
    type="button"
    className={styles.clearFiltersButton}
    onClick={() => {
      setAppointmentDateFilter("");
      setAppointmentStatusFilter("ALL");
      setAppointmentDoctorFilter("ALL");
    }}
  >
    Clear filters
  </button>

</div>

  {/* Appointment Views */}
  <div className={styles.appointmentTabs}>
    <button
      className={
        appointmentView === "upcoming"
          ? styles.activeAppointmentTab
          : ""
      }
      onClick={() => setAppointmentView("upcoming")}
    >
      Upcoming ({upcomingCount})
    </button>

    <button
      className={
        appointmentView === "confirmed"
          ? styles.activeAppointmentTab
          : ""
      }
      onClick={() => setAppointmentView("confirmed")}
    >
      Confirmed ({confirmedCount})
    </button>

    <button
      className={
        appointmentView === "checked-in"
          ? styles.activeAppointmentTab
          : ""
      }
      onClick={() => setAppointmentView("checked-in")}
    >
      Checked In (
        {appointments.filter(
          (appointment) => appointment.status === "CHECKED_IN"
        ).length}
      )
    </button>
    <button
      className={
        appointmentView === "canceled"
          ? styles.activeAppointmentTab
          : ""
      }
      onClick={() => setAppointmentView("canceled")}
    >
      Canceled ({canceledCount})
    </button>
  </div>

  {/* Appointment List */}

<div className={styles.appointmentList}>
{appointmentActionError && (
  <p role="alert" className={styles.scheduleError}>
    {appointmentActionError}
  </p>
)}
  {appointmentsLoading ? (
    <p className={styles.emptyAppointments}>
      Loading appointments...
    </p>
  ) : appointmentsError ? (
    <p className={styles.emptyAppointments} role="alert">
      {appointmentsError}
    </p>
  ) : filteredAppointments.length > 0 ? (
    filteredAppointments.map((appointment) => (
      <div
        key={appointment.id}
        className={styles.appointmentCard}
      >
        <div className={styles.appointmentDetails}>
          <strong>{appointment.patientName}</strong>
          <span>{appointment.doctorName}</span>
          <span>
            {new Date(
              `${appointment.date}T00:00:00`
            ).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </span>
          <span>
            {appointment.startTime} - {appointment.endTime}
          </span>
        </div>

        <span
          className={`${styles.appointmentStatus} ${
            styles[appointment.status.toLowerCase()]
          }`}
        >
          {appointment.status.replace("_", " ")}
        </span>
        <div className={styles.appointmentActions}>
  {appointment.status === "CONFIRMED" && (
    <>
      <button
    className={`${styles.actionButton} ${styles.checkInButton}`}
    onClick={() =>
    void updateAppointmentStatus(appointment, "CHECKED_IN")
    }
    disabled={updatingAppointmentId === appointment.id}
    >
    {updatingAppointmentId === appointment.id ? "Updating..." : "Check In"}
    </button>

    <button
   className={`${styles.actionButton} ${styles.completeButton}`}
    onClick={() =>
    void updateAppointmentStatus(appointment, "COMPLETED")
      }
  disabled={updatingAppointmentId === appointment.id}
>
  {updatingAppointmentId === appointment.id ? "Updating..." : "Complete"}
</button>

<button
  className={`${styles.actionButton} ${styles.cancelButton}`}
  onClick={() =>
    void updateAppointmentStatus(appointment, "CANCELLED")
  }
  disabled={updatingAppointmentId === appointment.id}
>
  {updatingAppointmentId === appointment.id ? "Updating..." : "Cancel"}
</button>
<button
  className={`${styles.actionButton} ${styles.noShowButton}`}
  onClick={() =>
    void updateAppointmentStatus(appointment, "NO_SHOW")
  }
  disabled={updatingAppointmentId === appointment.id}
>
  {updatingAppointmentId === appointment.id ? "Updating..." : "No-show"}
</button>
    </>
  )}
</div>
      </div>
    ))
  ) : (
    <p className={styles.emptyAppointments}>
      No appointments found in this category.
    </p>
  )}
</div>

</section>


      </main>

    </div>
  );
}
