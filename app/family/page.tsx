
"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Member = {
  id: string;
  nickname: string | null;
  role: string;
};

export default function FamilyPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const supabase = createClient();

  useEffect(() => {
    async function loadMembers() {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, nickname, role")
        .order("created_at", { ascending: true });

      if (error) {
        setError(error.message);
      } else {
        setMembers(data || []);
      }

      setLoading(false);
    }

    loadMembers();
  }, [supabase]);

  return (
    <main style={{
      minHeight: "100vh",
      background: "#F8F6EE",
      padding: "40px",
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

          {error && (
            <p style={{ color: "#B45353" }}>
              Unable to load members: {error}
            </p>
          )}

          {!loading && !error && members.length === 0 && (
            <p style={{ color: "#85877B" }}>
              No family members found.
            </p>
          )}

          {!loading && !error && members.map((member) => (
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
                    {member.role === "admin" ? "Administrator" : "Family Member"}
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
