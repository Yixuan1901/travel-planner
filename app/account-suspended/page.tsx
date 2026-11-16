
"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../utils/supabase/client";

export default function AccountSuspendedPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#F8F6EE",
      display: "grid",
      placeItems: "center",
      padding: "24px",
      color: "#394333",
      fontFamily: "Arial, sans-serif"
    }}>
      <section style={{
        maxWidth: "440px",
        width: "100%",
        background: "#FFFFFF",
        border: "1px solid #EAE8DC",
        borderRadius: "20px",
        padding: "36px 28px",
        textAlign: "center"
      }}>
        <div style={{ fontSize: "42px" }}>🔒</div>

        <h1 style={{ fontSize: "25px" }}>
          Account Suspended
        </h1>

        <p style={{
          color: "#85877B",
          lineHeight: 1.7,
          fontSize: "14px"
        }}>
          Your access to My Little Travel World has been
          temporarily suspended. Please contact the Admin
          if you think this is a mistake.
        </p>

        <button
          onClick={handleSignOut}
          style={{
            marginTop: "18px",
            padding: "12px 24px",
            border: "none",
            borderRadius: "10px",
            background: "#71845E",
            color: "#FFFFFF",
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          Sign Out
        </button>
      </section>
    </main>
  );
}
