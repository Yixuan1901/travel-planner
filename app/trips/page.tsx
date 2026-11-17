
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Trip = {
  id: string;
  name: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  traveller_count: number;
  cover_image_url: string | null;
  notes: string | null;
  created_by: string | null;
};

const emptyForm = {
  name: "",
  destination: "",
  start_date: "",
  end_date: "",
  traveller_count: "5",
  cover_image_url: "",
  notes: "",
  status: "upcoming",
};

const statusLabels: Record<string, string> = {
  upcoming: "Upcoming",
  ongoing: "Ongoing",
  completed: "Completed",
};

export default function TripsPage() {
  const supabase = useMemo(() => createClient(), []);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const isAdmin = role === "admin";

  async function loadTrips() {
    setLoading(true);
    setError("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Please log in again.");
      setLoading(false);
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError) {
      setError(profileError.message);
      setLoading(false);
      return;
    }

    setRole(profile?.role ?? "");

    const { data, error: tripsError } = await supabase
      .from("trips")
      .select("*")
      .order("start_date", { ascending: true });

    if (tripsError) {
      setError(tripsError.message);
    } else {
      setTrips((data ?? []) as Trip[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadTrips();
  }, []);

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  }

  function openEditForm(trip: Trip) {
    setEditingId(trip.id);

    setForm({
      name: trip.name,
      destination: trip.destination ?? "",
      start_date: trip.start_date ?? "",
      end_date: trip.end_date ?? "",
      traveller_count: String(trip.traveller_count ?? 1),
      cover_image_url: trip.cover_image_url ?? "",
      notes: trip.notes ?? "",
      status: trip.status ?? "upcoming",
    });

    setError("");
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("Please enter a trip name.");
      return;
    }

    if (
      form.start_date &&
      form.end_date &&
      form.end_date < form.start_date
    ) {
      setError("Return date cannot be earlier than departure date.");
      return;
    }

    const travellerCount = Number(form.traveller_count);

    if (!Number.isInteger(travellerCount) || travellerCount < 1) {
      setError("Traveller count must be at least 1.");
      return;
    }

    setSaving(true);

    const tripData = {
      name: form.name.trim(),
      destination: form.destination.trim() || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      traveller_count: travellerCount,
      cover_image_url: form.cover_image_url.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status,
      updated_at: new Date().toISOString(),
    };

    let result;

    if (editingId) {
      result = await supabase
        .from("trips")
        .update(tripData)
        .eq("id", editingId);
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("Please log in again.");
        setSaving(false);
        return;
      }

      result = await supabase
        .from("trips")
        .insert({
          ...tripData,
          created_by: user.id,
        });
    }

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setSaving(false);

    await loadTrips();
  }

  async function handleDelete(trip: Trip) {
    const confirmed = window.confirm(
      `Delete "${trip.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("trips")
      .delete()
      .eq("id", trip.id);

    if (error) {
      setError(error.message);
      return;
    }

    await loadTrips();
  }

  function formatDate(date: string | null) {
    if (!date) return "Date not set";

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-GB",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      }
    );
  }

  const pageStyle: React.CSSProperties = {
    minHeight: "100vh",
    background: "#F8F6EE",
    padding: "36px 20px",
    color: "#394333",
    fontFamily: "Arial, sans-serif",
  };

  const buttonStyle: React.CSSProperties = {
    border: "none",
    borderRadius: "10px",
    padding: "11px 17px",
    background: "#71845E",
    color: "white",
    fontWeight: 600,
    cursor: "pointer",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border: "1px solid #E5E3D8",
    borderRadius: "9px",
    fontSize: "14px",
    background: "#FFFFFF",
    color: "#394333",
    marginTop: "6px",
  };

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: "1100px", margin: "0 auto" }}>

        {/* Page Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            flexWrap: "wrap",
            marginBottom: "30px",
          }}
        >
          <div>
            <button
              onClick={() => {
                window.location.href = "/";
              }}
              style={{
                border: "1px solid #DDE2D2",
                borderRadius: "10px",
                padding: "9px 14px",
                background: "#FFFFFF",
                color: "#536448",
                fontWeight: 600,
                cursor: "pointer",
                marginBottom: "18px",
              }}
            >
              ← Back to Dashboard
            </button>

            <p
              style={{
                color: "#9A9A83",
                fontSize: "12px",
                letterSpacing: "2px",
                margin: "0 0 8px",
              }}
            >
              ✈ FAMILY TRAVEL HUB
            </p>

            <h1 style={{ fontSize: "32px", margin: 0 }}>
              My Trips
            </h1>

            <p style={{ color: "#85877B", marginTop: "9px" }}>
              All your family adventures, in one place.
            </p>
          </div>

          {isAdmin && (
            <button style={buttonStyle} onClick={openAddForm}>
              + Create New Trip
            </button>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div
            style={{
              background: "#FCEBE7",
              color: "#A34E42",
              padding: "12px 16px",
              borderRadius: "10px",
              marginBottom: "18px",
            }}
          >
            {error}
          </div>
        )}

        {/* Trip List */}
        {loading ? (
          <p>Loading your trips...</p>
        ) : trips.length === 0 ? (
          <div
            style={{
              background: "white",
              border: "1px solid #EAE8DC",
              borderRadius: "18px",
              padding: "55px 24px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "42px" }}>🧳</div>
            <h2>No trips yet</h2>
            <p style={{ color: "#85877B" }}>
              Your next family adventure starts here.
            </p>

            {isAdmin && (
              <button style={buttonStyle} onClick={openAddForm}>
                Create Your First Trip
              </button>
            )}
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
              gap: "20px",
            }}
          >
            {trips.map((trip) => (
              <article
                key={trip.id}
                style={{
                  background: "white",
                  border: "1px solid #EAE8DC",
                  borderRadius: "17px",
                  overflow: "hidden",
                }}
              >
                {trip.cover_image_url ? (
                  <img
                    src={trip.cover_image_url}
                    alt={trip.name}
                    style={{
                      width: "100%",
                      height: "175px",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      height: "145px",
                      background: "#E9EDDF",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "48px",
                    }}
                  >
                    ✈️
                  </div>
                )}

                <div style={{ padding: "20px" }}>
                  <span
                    style={{
                      display: "inline-block",
                      background: "#F1F2E9",
                      color: "#71845E",
                      borderRadius: "20px",
                      padding: "5px 10px",
                      fontSize: "11px",
                      fontWeight: 700,
                    }}
                  >
                    {statusLabels[trip.status] ?? trip.status}
                  </span>

                  <h2
                    style={{
                      fontSize: "21px",
                      margin: "13px 0 5px",
                    }}
                  >
                    {trip.name}
                  </h2>

                  <p
                    style={{
                      color: "#85877B",
                      margin: "0 0 15px",
                      fontSize: "14px",
                    }}
                  >
                    📍 {trip.destination || "Destination not set"}
                  </p>

                  <div
                    style={{
                      borderTop: "1px solid #F0EFE8",
                      paddingTop: "13px",
                      fontSize: "13px",
                      lineHeight: 2,
                      color: "#666D5E",
                    }}
                  >
                    <div>📅 {formatDate(trip.start_date)}</div>
                    <div>↔ {formatDate(trip.end_date)}</div>
                    <div>👨‍👩‍👧‍👦 {trip.traveller_count} travellers</div>
                  </div>

                  {trip.notes && (
                    <p
                      style={{
                        fontSize: "13px",
                        color: "#85877B",
                        lineHeight: 1.6,
                        marginTop: "12px",
                      }}
                    >
                      {trip.notes}
                    </p>
                  )}

                  {/* Trip Module Buttons */}
                  <div
                    style={{
                      display: "flex",
                      gap: "9px",
                      marginTop: "17px",
                    }}
                  >
                    <button
                      onClick={() => {
                        window.location.href = `/trips/${trip.id}/itinerary`;
                      }}
                      style={{
                        ...buttonStyle,
                        flex: 1,
                        background: "#E9EDDF",
                        color: "#536448",
                        padding: "11px 8px",
                      }}
                    >
                      🗓️ Itinerary
                    </button>

                    <button
                      onClick={() => {
                        window.location.href = `/trips/${trip.id}/packing`;
                      }}
                      style={{
                        ...buttonStyle,
                        flex: 1,
                        background: "#71845E",
                        padding: "11px 8px",
                      }}
                    >
                      🎒 Packing List
                    </button>
                  </div>

                  {/* Admin Actions */}
                  {isAdmin && (
                    <div
                      style={{
                        display: "flex",
                        gap: "9px",
                        marginTop: "12px",
                      }}
                    >
                      <button
                        onClick={() => openEditForm(trip)}
                        style={{
                          ...buttonStyle,
                          flex: 1,
                          background: "#E9EDDF",
                          color: "#536448",
                        }}
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(trip)}
                        style={{
                          ...buttonStyle,
                          background: "#F8EAE6",
                          color: "#A34E42",
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Add / Edit Trip Form */}
        {showForm && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(40,45,35,0.45)",
              display: "grid",
              placeItems: "center",
              padding: "16px",
              zIndex: 100,
              overflowY: "auto",
            }}
          >
            <form
              onSubmit={handleSave}
              style={{
                background: "#FFFFFF",
                borderRadius: "18px",
                padding: "25px",
                width: "100%",
                maxWidth: "520px",
                maxHeight: "90vh",
                overflowY: "auto",
                boxSizing: "border-box",
              }}
            >
              <h2 style={{ marginTop: 0 }}>
                {editingId ? "Edit Trip" : "Create New Trip"}
              </h2>

              <label>
                Trip Name *
                <input
                  style={inputStyle}
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="e.g. Japan 2027"
                  required
                />
              </label>

              <label style={{ display: "block", marginTop: "15px" }}>
                Destination
                <input
                  style={inputStyle}
                  value={form.destination}
                  onChange={(e) =>
                    setForm({ ...form, destination: e.target.value })
                  }
                  placeholder="e.g. Osaka, Kyoto & Nara"
                />
              </label>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                  marginTop: "15px",
                }}
              >
                <label>
                  Departure Date
                  <input
                    type="date"
                    style={inputStyle}
                    value={form.start_date}
                    onChange={(e) =>
                      setForm({ ...form, start_date: e.target.value })
                    }
                  />
                </label>

                <label>
                  Return Date
                  <input
                    type="date"
                    style={inputStyle}
                    value={form.end_date}
                    min={form.start_date || undefined}
                    onChange={(e) =>
                      setForm({ ...form, end_date: e.target.value })
                    }
                  />
                </label>
              </div>

              <label style={{ display: "block", marginTop: "15px" }}>
                Number of Travellers
                <input
                  type="number"
                  min="1"
                  step="1"
                  style={inputStyle}
                  value={form.traveller_count}
                  onChange={(e) =>
                    setForm({ ...form, traveller_count: e.target.value })
                  }
                />
              </label>

              <label style={{ display: "block", marginTop: "15px" }}>
                Cover Image URL
                <input
                  type="url"
                  style={inputStyle}
                  value={form.cover_image_url}
                  onChange={(e) =>
                    setForm({ ...form, cover_image_url: e.target.value })
                  }
                  placeholder="Paste an image URL (optional)"
                />
              </label>

              <label style={{ display: "block", marginTop: "15px" }}>
                Trip Status
                <select
                  style={inputStyle}
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value })
                  }
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                </select>
              </label>

              <label style={{ display: "block", marginTop: "15px" }}>
                Notes
                <textarea
                  style={{ ...inputStyle, minHeight: "85px" }}
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  placeholder="Anything to remember about this trip..."
                />
              </label>

              {error && (
                <p style={{ color: "#A34E42", fontSize: "13px" }}>
                  {error}
                </p>
              )}

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  marginTop: "22px",
                  justifyContent: "flex-end",
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  style={{
                    ...buttonStyle,
                    background: "#F0EFE8",
                    color: "#59604F",
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={buttonStyle}
                >
                  {saving ? "Saving..." : "Save Trip"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
