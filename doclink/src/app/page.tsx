
"use client";

import { useEffect, useState } from "react";
import styles from "./clinic/clinic.module.css";
type Slot = {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  status: "available" | "booked" | "pending";
};
export default function ClinicDashboard() {
  const [displayedMonth, setDisplayedMonth] = useState(
    new Date(2026, 10, 1)
  );

  const [selectedDate, setSelectedDate] = useState(
    new Date(2026, 10, 20)
  );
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
const [showSlotForm, setShowSlotForm] = useState(false);

const [newSlotDate, setNewSlotDate] = useState("");
const [newStartTime, setNewStartTime] = useState("");
const [newEndTime, setNewEndTime] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  // Set the actual current date after the page loads.
  useEffect(() => {
    const today = new Date();

    setDisplayedMonth(
      new Date(today.getFullYear(), today.getMonth(), 1)
    );

    setSelectedDate(today);
  }, []);
  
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

        <a
          href="/"
          className={`${styles.navLink} ${styles.activeLink}`}
        >
          Dashboard
        </a>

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
              <p>Manage your clinic's available time slots.</p>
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

      </main>

    </div>
  );
}
