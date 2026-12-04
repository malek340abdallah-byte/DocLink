
"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import styles from "./clinic/clinic.module.css";
type Slot = {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  status: "available" | "booked" | "pending";
};
type Appointment = {
  id: string;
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
  const [slots, setSlots] = useState<Slot[]>([
  {
    id: 1,
    date: "2026-11-21",
    startTime: "09:00",
    endTime: "09:30",
    status: "available",
  },
  {
    id: 2,
    date: "2026-11-21",
    startTime: "09:30",
    endTime: "10:00",
    status: "booked",
  },
  {
    id: 3,
    date: "2026-11-21",
    startTime: "10:00",
    endTime: "10:30",
    status: "pending",
  },
]);
const [appointments, setAppointments] = useState<Appointment[]>([
  {
    id: "1",
    patientName: "John Smith",
    doctorName: "Dr. Ahmad",
    date: "2026-11-25",
    startTime: "09:00",
    endTime: "09:30",
    status: "CONFIRMED",
  },
  {
    id: "2",
    patientName: "Sarah Johnson",
    doctorName: "Dr. Ahmad",
    date: "2026-11-26",
    startTime: "10:00",
    endTime: "10:30",
    status: "CHECKED_IN",
  },
  {
    id: "3",
    patientName: "Michael Brown",
    doctorName: "Dr. Ahmad",
    date: "2026-11-27",
    startTime: "11:00",
    endTime: "11:30",
    status: "CANCELLED",
  },
  {
    id: "4",
    patientName: "Emma Wilson",
    doctorName: "Dr. Ahmad",
    date: "2026-11-28",
    startTime: "12:00",
    endTime: "12:30",
    status: "COMPLETED",
  },
  {
    id: "5",
    patientName: "David Miller",
    doctorName: "Dr. Ahmad",
    date: "2026-11-29",
    startTime: "14:00",
    endTime: "14:30",
    status: "NO_SHOW",
  },
]);
const [appointmentView, setAppointmentView] = useState<
  "upcoming" | "confirmed" | "canceled"
>("upcoming");
const [appointmentSearch, setAppointmentSearch] = useState("");
const [showSlotForm, setShowSlotForm] = useState(false);

const [newSlotDate, setNewSlotDate] = useState("");
const [newStartTime, setNewStartTime] = useState("");
const [newEndTime, setNewEndTime] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
 
  
function addSlot() {
  if (!newSlotDate || !newStartTime || !newEndTime) {
    alert("Please fill in all fields.");
    return;
  }

  if (newStartTime >= newEndTime) {
    alert("End time must be after start time.");
    return;
  }

  const newSlot: Slot = {
    id: Date.now(),
    date: newSlotDate,
    startTime: newStartTime,
    endTime: newEndTime,
    status: "available",
  };

  setSlots([...slots, newSlot]);

  setNewSlotDate("");
  setNewStartTime("");
  setNewEndTime("");
  setShowSlotForm(false);
}
function deleteSlot(id: number) {
  const slot = slots.find((slot) => slot.id === id);

  if (!slot || slot.status !== "available") {
    alert("Only available slots can be deleted.");
    return;
  }

  const confirmed = window.confirm(
    "Are you sure you want to delete this slot?"
  );

  if (confirmed) {
    setSlots(slots.filter((slot) => slot.id !== id));
  }
}
const filteredAppointments = appointments.filter((appointment) => {
  const matchesSearch =
    appointment.patientName
      .toLowerCase()
      .includes(appointmentSearch.toLowerCase()) ||
    appointment.doctorName
      .toLowerCase()
      .includes(appointmentSearch.toLowerCase());

  if (!matchesSearch) {
    return false;
  }

  if (appointmentView === "confirmed") {
    return appointment.status === "CONFIRMED";
  }

  if (appointmentView === "canceled") {
    return appointment.status === "CANCELLED";
  }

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
            <p>Total Slots</p>
            <h2>24</h2>
          </div>

          <div className={styles.statCard}>
            <p>Booked Appointments</p>
            <h2>16</h2>
          </div>

          <div className={styles.statCard}>
            <p>Available Slots</p>
            <h2>8</h2>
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
        <section className={styles.slotManagement}>

          <div className={styles.slotHeader}>
            <div>
              <h2>Appointment Slot Management</h2>
              <p>Manage your clinic&apos;s available time slots.</p>
            </div>

            <button
              className={styles.addButton}
              onClick={() => setShowSlotForm(!showSlotForm)}
            >
              + Add Slot
            </button>
          </div>

          {/* Add Slot Form */}
          {showSlotForm && (
            <div className={styles.slotForm}>
              <h3>Create New Slot</h3>

              <label>Date</label>
              <input
                type="date"
                value={newSlotDate}
                onChange={(e) => setNewSlotDate(e.target.value)}
              />

              <label>Start Time</label>
              <input
                type="time"
                value={newStartTime}
                onChange={(e) => setNewStartTime(e.target.value)}
              />

              <label>End Time</label>
              <input
                type="time"
                value={newEndTime}
                onChange={(e) => setNewEndTime(e.target.value)}
              />

              <div className={styles.formButtons}>
              <button className={styles.addButton} onClick={addSlot}>
              Save Slot
              </button>

              <button
                className={styles.cancelButton}
                onClick={() => setShowSlotForm(false)}
                  >
                Cancel
              </button>
              
              </div>
            </div>
          )}

          {/* Slots List */}
          <div className={styles.slotList}>
            {slots.map((slot) => (
              <div key={slot.id} className={styles.slotItem}>

                <div className={styles.slotInfo}>
                  <strong>{slot.date}</strong>
                  <span>
                    {slot.startTime} - {slot.endTime}
                  </span>
                </div>

                <span className={`${styles.slotStatus} ${styles[slot.status]}`}>
                  {slot.status}
                </span>
                <button
                    className={styles.deleteButton}
                    onClick={() => deleteSlot(slot.id)}
                    disabled={slot.status !== "available"}
                >
                Delete
                </button>

              </div>
            ))}
          </div>

        </section>

{/* Appointment Management */}
<section className={styles.appointmentManagement}>
  <div className={styles.appointmentHeader}>
    <div>
      <h2>Appointment Management</h2>
      <p>View and manage your clinic appointments.</p>
    </div>
  </div>
  <div className={styles.appointmentSearch}>
  <input
    type="text"
    placeholder="Search by patient or doctor name..."
    value={appointmentSearch}
    onChange={(e) => setAppointmentSearch(e.target.value)}
  />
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
    {filteredAppointments.length > 0 ? (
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
