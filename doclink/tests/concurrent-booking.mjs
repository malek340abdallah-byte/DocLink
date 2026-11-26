
import "dotenv/config";
import pg from "pg";
import { randomUUID } from "node:crypto";

const { Client } = pg;

if (!process.env.DIRECT_URL) {
  throw new Error("DIRECT_URL is missing from .env");
}

const connect = async () => {
  const client = new Client({
    connectionString: process.env.DIRECT_URL,
  });
  await client.connect();
  return client;
};

// Unique synthetic IDs for this test run
const ids = {
  doctor: randomUUID(),
  authUser: randomUUID(),
  clinicA: randomUUID(),
  clinicB: randomUUID(),
  assignmentA: randomUUID(),
  assignmentB: randomUUID(),
  patient: randomUUID(),
  bookingA: randomUUID(),
  bookingB: randomUUID(),
};

const reference = randomUUID();

let admin;
let setupComplete = false;

async function attemptBooking(clinicId, bookingId, suffix) {
  const client = await connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `INSERT INTO public.appointments (
        id, doctor_id, clinic_id, patient_id,
        starts_at, ends_at, booking_reference,
        updated_at
      )
      VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, NOW()
      )`,
      [
        bookingId,
        ids.doctor,
        clinicId,
        ids.patient,
        "2026-12-01T08:00:00Z",
        "2026-12-01T08:20:00Z",
        `${reference}-${suffix}`,
      ]
    );

    await client.query("COMMIT");
    return { success: true, suffix };
  } catch (error) {
    await client.query("ROLLBACK");

    return {
      success: false,
      suffix,
      code: error.code,
    };
  } finally {
    await client.end();
  }
}

try {
  admin = await connect();

  // Create isolated synthetic test records
  await admin.query("BEGIN");

  await admin.query(
    `INSERT INTO public.doctors
     (id, auth_user_id, full_name, specialty,
      consultation_minutes)
     VALUES ($1, $2, 'Concurrency Test Doctor',
             'General Medicine', 20)`,
    [ids.doctor, ids.authUser]
  );

  await admin.query(
    `INSERT INTO public.clinics (id, name, timezone)
     VALUES
     ($1, 'Test Clinic A', 'Asia/Beirut'),
     ($2, 'Test Clinic B', 'Asia/Beirut')`,
    [ids.clinicA, ids.clinicB]
  );

  await admin.query(
    `INSERT INTO public.doctor_clinic_assignments
     (id, doctor_id, clinic_id, status, accepted_at)
     VALUES
     ($1, $3, $4, 'ACTIVE', NOW()),
     ($2, $3, $5, 'ACTIVE', NOW())`,
    [
      ids.assignmentA,
      ids.assignmentB,
      ids.doctor,
      ids.clinicA,
      ids.clinicB,
    ]
  );

  await admin.query(
    `INSERT INTO public.patients (id, full_name, email)
     VALUES ($1, 'Concurrency Test Patient',
             'concurrency-test@example.com')`,
    [ids.patient]
  );

  await admin.query("COMMIT");
  setupComplete = true;

  console.log("Starting two concurrent bookings...");

  // Two independent connections, running concurrently
  const results = await Promise.all([
    attemptBooking(ids.clinicA, ids.bookingA, "A"),
    attemptBooking(ids.clinicB, ids.bookingB, "B"),
  ]);

  console.table(results);

  // Verify what PostgreSQL actually stored
  const check = await admin.query(
    `SELECT id FROM public.appointments
     WHERE id = ANY($1::uuid[])`,
    [[ids.bookingA, ids.bookingB]]
  );

  const successCount = results.filter(r => r.success).length;
  const conflictCount = results.filter(
    r => !r.success && r.code === "23P01"
  ).length;

  if (
    successCount === 1 &&
    conflictCount === 1 &&
    check.rowCount === 1
  ) {
    console.log("PASS: Exactly one booking confirmed.");
    console.log("PASS: Other booking rejected with 23P01.");
  } else {
    throw new Error(
      `TEST FAILED: ${JSON.stringify(results)}, ` +
      `stored=${check.rowCount}`
    );
  }

} catch (error) {
  console.error("TEST ERROR:", error.message);
  process.exitCode = 1;

} finally {
  if (admin) {
    if (setupComplete) {
      // Remove only records created by this test
      try {
        await admin.query("BEGIN");

        await admin.query(
          `DELETE FROM public.appointments
           WHERE id = ANY($1::uuid[])`,
          [[ids.bookingA, ids.bookingB]]
        );

        await admin.query(
          `DELETE FROM public.doctor_clinic_assignments
           WHERE id = ANY($1::uuid[])`,
          [[ids.assignmentA, ids.assignmentB]]
        );

        await admin.query(
          `DELETE FROM public.patients WHERE id = $1`,
          [ids.patient]
        );

        await admin.query(
          `DELETE FROM public.clinics
           WHERE id = ANY($1::uuid[])`,
          [[ids.clinicA, ids.clinicB]]
        );

        await admin.query(
          `DELETE FROM public.doctors WHERE id = $1`,
          [ids.doctor]
        );

        await admin.query("COMMIT");
        console.log("Test data cleaned up.");
      } catch (error) {
        await admin.query("ROLLBACK");
        console.error("Cleanup failed:", error.message);
        process.exitCode = 1;
      }
    } else {
      await admin.query("ROLLBACK").catch(() => {});
    }

    await admin.end();
  }
}
