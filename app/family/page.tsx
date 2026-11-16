
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Member = {
  id: string;
  nickname: string | null;
  role: string;
  is_active: boolean;
};

type Invitation = {
  id: string;
  email: string;
  status: string;
  created_at: string;
};

export default function FamilyPage() {
  const supabase = useMemo(() => createClient(), []);

  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<"success" | "error" | "">("");

  async function loadData() {
    setLoading(true);

    const [memberResult, invitationResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, nickname, role, is_active")
        .order("created_at", { ascending: true }),

      supabase
        .from("family_invitations")
        .select("id, email, status, created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
    ]);

    if (memberResult.error) {
      setMessage(memberResult.error.message);
      setMessageType("error");
    } else {
      setMembers(memberResult.data || []);
    }

    if (invitationResult.error) {
      setMessage(invitationResult.error.message);
      setMessageType("error");
    } else {
      setInvitations(invitationResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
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
        await loadData();
      }
    } catch {
      setMessage("Something went wrong. Please try again.");
      setMessageType("error");
    }

    setSending(false);
  }

  async function handleToggleStatus(member: Member) {
    const nextStatus = !member.is_active;

    const confirmed = window.confirm(
      nextStatus
        ? `Restore access for ${member.nickname}?`
        : `Suspend access for ${member.nickname}?`
    );

    if (!confirmed) return;

    setMessage("");
    setMessageType("");
    setUpdatingMemberId(member.id);

    try {
      const response = await fetch("/api/family/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          memberId: member.id,
          isActive: nextStatus,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setMessage(result.error || "Unable to update member status.");
        setMessageType("error");
      } else {
        setMessage(
          nextStatus
            ? "Member access restored successfully."
            : "Member access suspended successfully."
        );
        setMessageType("success");

        await loadData();
      }
    } catch {
      setMessage("Something went wrong. Please try again.");
      setMessageType("error");
    }

    setUpdatingMemberId("");
  }

  const activeMembers = members.filter(
    (member) => Boolean(member.nickname?.trim())
  );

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

        <p style={{
          color: "#85877B",
          marginBottom: "32px"
        }}>
          Manage your little travel team.
        </p>

        {/* Invite Member */}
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
                  fontSize: "14px"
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
        </section>

        {/* Pending Invitations */}
        <section style={{
          background: "#FFFFFF",
          borderRadius: "18px",
          padding: "24px",
          border: "1px solid #EAE8DC",
          marginBottom: "24px"
        }}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px"
          }}>
            <h2 style={{ fontSize: "19px", margin: 0 }}>
              Pending Invitations
            </h2>

            <span style={{
              background: "#FFF3DD",
              color: "#A47735",
              borderRadius: "20px",
              padding: "7px 13px",
              fontSize: "13px"
            }}>
              {invitations.length} Pending
            </span>
          </div>

          {loading && <p>Loading invitations...</p>}

          {!loading && invitations.length === 0 && (
            <p style={{ color: "#85877B", fontSize: "14px" }}>
              No pending invitations.
            </p>
          )}

          {!loading && invitations.map((invitation) => (
            <div key={invitation.id} style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              padding: "16px 0",
              borderTop: "1px solid #F0EFE8"
            }}>
              <div>
                <div style={{ fontWeight: 600 }}>
                  {invitation.email}
                </div>
                <div style={{
                  color: "#99998D",
                  fontSize: "12px",
                  marginTop: "5px"
                }}>
                  Invited on{" "}
                  {new Date(invitation.created_at).toLocaleDateString()}
                </div>
              </div>

              <span style={{
                background: "#FFF3DD",
                color: "#A47735",
                padding: "6px 12px",
                borderRadius: "20px",
                fontSize: "12px"
              }}>
                Pending
              </span>
            </div>
          ))}
        </section>

        {/* Family Members */}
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
              Family Members
            </h2>

            <span style={{
              background: "#EEF2E8",
              color: "#71845E",
              borderRadius: "20px",
              padding: "7px 13px",
              fontSize: "13px"
            }}>
              {activeMembers.length} Members
            </span>
          </div>

          {loading && <p>Loading family members...</p>}

          {!loading && activeMembers.length === 0 && (
            <p style={{ color: "#85877B" }}>
              No family members found.
            </p>
          )}

          {!loading && activeMembers.map((member) => (
            <div key={member.id} style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "16px",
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
                    {member.nickname}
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

              <div style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap"
              }}>
                <span style={{
                  background: member.is_active ? "#EEF2E8" : "#FCEAEA",
                  color: member.is_active ? "#71845E" : "#B45353",
                  padding: "6px 12px",
                  borderRadius: "20px",
                  fontSize: "12px"
                }}>
                  {member.is_active ? "Active" : "Suspended"}
                </span>

                {member.role === "member" && (
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(member)}
                    disabled={updatingMemberId === member.id}
                    style={{
                      padding: "8px 13px",
                      border: "1px solid #DEDCCF",
                      borderRadius: "9px",
                      background: "#FFFFFF",
                      color: member.is_active ? "#B45353" : "#527747",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: updatingMemberId === member.id
                        ? "not-allowed"
                        : "pointer",
                      opacity: updatingMemberId === member.id ? 0.6 : 1
                    }}
                  >
                    {updatingMemberId === member.id
                      ? "Updating..."
                      : member.is_active
                        ? "Suspend"
                        : "Restore"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>

        {message && (
          <p style={{
            marginTop: "18px",
            fontSize: "14px",
            color: messageType === "success" ? "#527747" : "#B45353"
          }}>
            {message}
          </p>
        )}

      </div>
    </main>
  );
}

   
