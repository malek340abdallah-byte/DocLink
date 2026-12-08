
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import "./login.css";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { error: loginError } =
        await supabase.auth.signInWithPassword({ email, password });

      if (loginError) throw loginError;

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="loginPage">
      <div className="loginContainer">
        <section className="loginBrand">
          <div>
            <div className="loginLogo">
              <span className="loginLogoIcon">D</span>
              <span>DocLink</span>
            </div>

            <h1>Healthcare management, made simpler.</h1>

            <p className="brandDescription">
              Manage appointments, organize doctor schedules, and keep
              your clinic connected in one place.
            </p>
          </div>

          <p className="brandFooter">
            Your clinic. Your appointments. One platform.
          </p>
        </section>

        <section className="loginFormSection">
          <form className="loginForm" onSubmit={handleLogin}>
            <div>
              <p className="welcomeText">WELCOME BACK</p>
              <h2>Sign in</h2>
              <p className="formDescription">
                Enter your account details to access your clinic dashboard.
              </p>
            </div>

            <div className="loginField">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email"
              />
            </div>

            <div className="loginField">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
              />
            </div>

            {error && <p className="loginError" role="alert">{error}</p>}

            <button className="loginButton" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>

            <p className="loginFooter">
              Secure access to your DocLink clinic dashboard.
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
