
"use client";

import { useEffect, useState } from "react";
import styles from "./clinic/clinic.module.css";
export default function ClinicDashboard() {
  const [displayedMonth, setDisplayedMonth] = useState(
    new Date(2026, 10, 1)
  );

  const [selectedDate, setSelectedDate] = useState(
    new Date(2026, 10, 20)
  );

  // Set the actual current date after the page loads.
  useEffect(() => {
    const today = new Date();

    setDisplayedMonth(
      new Date(today.getFullYear(), today.getMonth(), 1)
    );

    setSelectedDate(today);
  }, []);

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
      <aside className={styles.sidebar}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>+</span>
          DocLink
        </div>

        <p className={styles.menuLabel}>MENU</p>

        <a
          href="/clinic"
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

      </main>
    </div>
  );
}
