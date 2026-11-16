
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Member = {
  id: string;
  nickname: string | null;
  role: string;
};

export default function FamilyPage() {
  const supabase = useMemo(() => createClient(), []);

  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | "">("");

  async function loadMembers() {
    setLoading(true);

    const { data, error } = await supabase
      .from("profiles")
      .select("id, nickname, role")
      .order("created_at", { ascending: true });

    if (error) {
      setMessage(error.message);
      setMessageType("error");
    } else {
      setMembers(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadMembers();
  }, []);

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setMessageType("");

    if (!email.trim()) {
      setMessage("Please enter an email address.");
      setMessageType("error");
      return;
    }

    setSending(true);

    try {
      const response = await fetch("/api/family/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email.trim() }),
      });

      const result = await response.json();

      if (!response.ok) {
        setMessage(result.error || "Unable to send invitation.");
        setMessageType("error");
      } else {
        setMessage("Invitation sent successfully!");
        setMessageType("success");
        setEmail("");
      }
    } catch {
      setMessage("Something went wrong. Please try again.");
      setMessageType("error");
    }

    setSending(false);
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#F8F6EE",
      padding: "40px 20px",
      color: "#394333",
      fontFamily: "Arial, sans-serif"
    }}>
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
        <a href="/" style={{
          color: "#71845E",
          textDecoration: "none",
          fontSize: "14px"
        }}>
          ← Back to Dashboard
        </a>

        <h1 style={{
          fontSize: "32px",
          marginTop: "28px",
          marginBottom: "8px"
        }}>
          Family Members
        </h1>

        <p style={{ color: "#85877B", marginBottom: "32px" }}>
          Manage your little travel team.
        </p>

        <section style={{
          background: "#FFFFFF",
          borderRadius: "18px",
          padding: "24px",
          border: "1px solid #EAE8DC",
          marginBottom: "24px"
        }}>
          <h2 style={{ fontSize: "19px", marginTop: 0 }}>
            ✉️ Invite a Family Member
          </h2>

          <p style={{
            color: "#85877B",
            fontSize: "14px",
            lineHeight: 1.6
          }}>
            Send an invitation to let a family member join your travel hub.
          </p>

          <form onSubmit={handleInvite}>
            <label style={{
              display: "block",
              fontSize: "14px",
              fontWeight: 600,
              marginBottom: "8px"
            }}>
              Email Address
            </label>

            <div style={{
              display: "flex",
              gap: "10px",
              flexWrap: "wrap"
            }}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="family@example.com"
                required
                style={{
                  flex: "1 1 240px",
                  minWidth: 0,
                  padding: "13px 14px",
                  border: "1px solid #DEDCCF",
                  borderRadius: "10px",
                  fontSize: "14px",
                  outlineColor: "#879B70"
                }}
              />

              <button
                type="submit"
                disabled={sending}
                style={{
                  padding: "13px 22px",
                  border: "none",
                  borderRadius: "10px",
                  background: sending ? "#A9B49B" : "#71845E",
                  color: "#FFFFFF",
                  fontSize: "14px",
                  fontWeight: 600,
                  cursor: sending ? "not-allowed" : "pointer"
                }}
              >
                {sending ? "Sending..." : "Send Invitation"}
              </button>
            </div>
          </form>

          {message && (
            <p style={{
              marginTop: "14px",
              marginBottom: 0,
              fontSize: "14px",
              color: messageType === "success" ? "#527747" : "#B45353"
            }}>
              {message}
            </p>
          )}
        </section>

        <section style={{
          background: "#FFFFFF",
          borderRadius: "18px",
          padding: "24px",
          border: "1px solid #EAE8DC"
        }}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "24px"
          }}>
            <h2 style={{ fontSize: "19px", margin: 0 }}>
              Active Members
            </h2>

            <span style={{
              background: "#EEF2E8",
              color: "#71845E",
              borderRadius: "20px",
              padding: "7px 13px",
              fontSize: "13px"
            }}>
              {members.length} Members
            </span>
          </div>

          {loading && <p>Loading family members...</p>}

          {!loading && members.length === 0 && (
            <p style={{ color: "#85877B" }}>
              No family members found.
            </p>
          )}

          {!loading && members.map((member) => (
            <div key={member.id} style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "18px 0",
              borderTop: "1px solid #F0EFE8"
            }}>
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: "14px"
              }}>
                <div style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "50%",
                  background: "#EEF2E8",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "20px"
                }}>
                  ✈️
                </div>

                <div>
                  <div style={{ fontWeight: 600 }}>
                    {member.nickname || "Unnamed Member"}
                  </div>
                  <div style={{
                    color: "#99998D",
                    fontSize: "13px",
                    marginTop: "4px"
                  }}>
                    {member.role === "admin"
                      ? "Administrator"
                      : "Family Member"}
                  </div>
                </div>
              </div>

              <span style={{
                background: "#EEF2E8",
                color: "#71845E",
                padding: "6px 12px",
                borderRadius: "20px",
                fontSize: "12px"
              }}>
                Active
              </span>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}

      </div>
    </main>
  );
}
