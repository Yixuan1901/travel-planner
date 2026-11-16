
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../utils/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingInvite, setCheckingInvite] = useState(true);

  // Handle Supabase invitation links
  useEffect(() => {
    async function handleInvite() {
      const hash = window.location.hash;

      if (!hash) {
        setCheckingInvite(false);
        return;
      }

      const params = new URLSearchParams(hash.substring(1));

      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const type = params.get("type");

      if (type !== "invite" || !accessToken || !refreshToken) {
        setCheckingInvite(false);
        return;
      }

      // Remove tokens from the browser address bar
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );

      setLoading(true);

      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (error) {
        setError("Invitation verification failed. Please request a new invitation.");
        setLoading(false);
        setCheckingInvite(false);
        return;
      }

      router.replace("/update-password");
      router.refresh();
    }

    handleInvite();
  }, [router, supabase]);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.push("/");
    router.refresh();
  }

  if (checkingInvite) {
    return (
      <main style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#F8F6EE",
        color: "#687B52",
      }}>
        Checking your invitation...
      </main>
    );
  }

  return (
    <main style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "24px",
      background: "#F8F6EE",
      fontFamily: "Arial, sans-serif",
    }}>
      <section style={{
        width: "100%",
        maxWidth: "420px",
        background: "#FFFFFF",
        borderRadius: "24px",
        padding: "40px 32px",
        boxShadow: "0 8px 30px rgba(80, 90, 60, 0.08)",
        textAlign: "center",
      }}>
        <div style={{ fontSize: "42px", marginBottom: "12px" }}>
          ✈️
        </div>

        <h1 style={{
          color: "#687B52",
          fontSize: "28px",
          margin: "0 0 8px",
        }}>
          My Little Travel World
        </h1>

        <p style={{
          color: "#99947F",
          fontSize: "14px",
          marginBottom: "32px",
        }}>
          Your family's little travel corner 🌿
        </p>

        <h2 style={{
          color: "#4D5741",
          fontSize: "22px",
          marginBottom: "8px",
        }}>
          Welcome Back!
        </h2>

        <p style={{
          color: "#99947F",
          fontSize: "14px",
          marginBottom: "28px",
        }}>
          Sign in to continue your journey.
        </p>

        <form onSubmit={handleLogin}>
          <div style={{ textAlign: "left", marginBottom: "18px" }}>
            <label style={{
              display: "block",
              color: "#59644B",
              fontSize: "13px",
              marginBottom: "8px",
            }}>
              Email Address
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              autoComplete="email"
              style={{
                width: "100%",
                padding: "13px",
                border: "1px solid #E5E4D8",
                borderRadius: "10px",
                fontSize: "14px",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div style={{ textAlign: "left", marginBottom: "12px" }}>
            <label style={{
              display: "block",
              color: "#59644B",
              fontSize: "13px",
              marginBottom: "8px",
            }}>
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              autoComplete="current-password"
              style={{
                width: "100%",
                padding: "13px",
                border: "1px solid #E5E4D8",
                borderRadius: "10px",
                fontSize: "14px",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div style={{ textAlign: "right", marginBottom: "22px" }}>
            <a href="/forgot-password" style={{
              color: "#87966C",
              fontSize: "13px",
              textDecoration: "none",
            }}>
              Forgot Password?
            </a>
          </div>

          {error && (
            <p style={{
              color: "#B45353",
              fontSize: "13px",
              marginBottom: "16px",
            }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              padding: "14px",
              border: "none",
              borderRadius: "12px",
              background: "#82946A",
              color: "white",
              fontSize: "15px",
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            {loading ? "Please wait..." : "Let's Travel Together ♡"}
          </button>
        </form>

        <p style={{
          color: "#B0AA98",
          fontSize: "12px",
          marginTop: "28px",
        }}>
          Made with love for our family adventures ♡
        </p>
      </section>
    </main>
  );
}
