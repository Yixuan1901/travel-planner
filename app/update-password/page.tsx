
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../utils/supabase/client";

export default function UpdatePasswordPage() {
  const supabase = createClient();
  const router = useRouter();

  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    if (!nickname.trim()) {
      setMessage("Please enter your nickname.");
      return;
    }

    if (password.length < 8) {
      setMessage("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    // Update account password
    const { error: passwordError } =
      await supabase.auth.updateUser({ password });

    if (passwordError) {
      setLoading(false);
      setMessage(passwordError.message);
      return;
    }

    // Save nickname to the member's profile
    const { error: nicknameError } = await supabase.rpc(
      "set_my_nickname",
      { p_nickname: nickname.trim() }
    );

    setLoading(false);

    if (nicknameError) {
      setMessage(
        "Password updated, but nickname could not be saved. Please try again."
      );
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "#f8f5eb",
      padding: "24px"
    }}>
      <form
        onSubmit={handleUpdatePassword}
        style={{
          width: "100%",
          maxWidth: "400px",
          background: "white",
          padding: "32px",
          borderRadius: "20px"
        }}
      >
        <h1>Welcome to My Little Travel World 🌿</h1>
        <p>Complete your family account setup.</p>

        <label>Nickname</label>
        <input
          type="text"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="e.g. Daddy, Mummy"
          required
          maxLength={30}
          style={{
            width: "100%",
            padding: "12px",
            margin: "8px 0 16px",
            boxSizing: "border-box"
          }}
        />

        <label>New Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          style={{
            width: "100%",
            padding: "12px",
            margin: "8px 0 16px",
            boxSizing: "border-box"
          }}
        />

        <label>Confirm Password</label>
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={8}
          style={{
            width: "100%",
            padding: "12px",
            margin: "8px 0 16px",
            boxSizing: "border-box"
          }}
        />

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            padding: "12px",
            border: "none",
            borderRadius: "10px",
            background: "#788b65",
            color: "white",
            cursor: "pointer"
          }}
        >
          {loading ? "Setting up..." : "Complete Setup"}
        </button>

        {message && (
          <p style={{ color: "#b45309" }}>{message}</p>
        )}
      </form>
    </main>
  );
}
