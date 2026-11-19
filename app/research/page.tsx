
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Trip = {
  id: string;
  name: string;
  destination: string | null;
};

type ResearchItem = {
  id: string;
  trip_id: string;
  user_id: string;
  title: string;
  category: string;
  item_type: string;
  location: string | null;
  address: string | null;
  website_url: string | null;
  google_maps_url: string | null;
  estimated_cost: number | null;
  currency: string;
  notes: string | null;
  status: string;
};

const categories = [
  { value: "sightseeing", label: "Sightseeing" },
  { value: "food", label: "Food" },
  { value: "shopping", label: "Shopping" },
  { value: "transport", label: "Transport" },
  { value: "hotel", label: "Hotel" },
  { value: "activity", label: "Activity" },
  { value: "other", label: "Other" },
];

const emptyForm = {
  title: "",
  category: "other",
  item_type: "research",
  location: "",
  address: "",
  website_url: "",
  google_maps_url: "",
  estimated_cost: "",
  currency: "JPY",
  notes: "",
  status: "saved",
};

export default function ResearchPage() {
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState("");
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [items, setItems] = useState<ResearchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<"success" | "error" | "">("");

  useEffect(() => {
    async function initialize() {
      const { data: authData } = await supabase.auth.getUser();

      if (!authData.user) {
        setMessage("Please log in first.");
        setMessageType("error");
        setLoading(false);
        return;
      }

      setUserId(authData.user.id);

      const { data, error } = await supabase
        .from("trips")
        .select("id, name, destination")
        .order("start_date", { ascending: true });

      if (error) {
        setMessage(error.message);
        setMessageType("error");
      } else {
        setTrips(data || []);
        if (data && data.length > 0) {
          setSelectedTripId(data[0].id);
        } else {
          setLoading(false);
        }
      }
    }

    initialize();
  }, [supabase]);

  async function loadItems(tripId: string, currentUserId: string) {
    if (!tripId || !currentUserId) return;

    setLoading(true);

    const { data, error } = await supabase
      .from("trip_research")
      .select("*")
      .eq("trip_id", tripId)
      .eq("user_id", currentUserId)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      setMessageType("error");
    } else {
      setItems(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (selectedTripId && userId) {
      loadItems(selectedTripId, userId);
    }
  }, [selectedTripId, userId]);

  function openNewForm(type: string) {
    setEditingId("");
    setForm({
      ...emptyForm,
      item_type: type,
    });
    setShowForm(true);
    setMessage("");
  }

  function openEditForm(item: ResearchItem) {
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category,
      item_type: item.item_type,
      location: item.location || "",
      address: item.address || "",
      website_url: item.website_url || "",
      google_maps_url: item.google_maps_url || "",
      estimated_cost:
        item.estimated_cost === null
          ? ""
          : String(item.estimated_cost),
      currency: item.currency || "JPY",
      notes: item.notes || "",
      status: item.status,
    });
    setShowForm(true);
    setMessage("");
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim() || !selectedTripId || !userId) return;

    const cost =
      form.estimated_cost.trim() === ""
        ? null
        : Number(form.estimated_cost);

    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
      setMessage("Please enter a valid estimated cost.");
      setMessageType("error");
      return;
    }

    setSaving(true);
    setMessage("");

    const payload = {
      trip_id: selectedTripId,
      user_id: userId,
      title: form.title.trim(),
      category: form.category,
      item_type: form.item_type,
      location: form.location.trim() || null,
      address: form.address.trim() || null,
      website_url: form.website_url.trim() || null,
      google_maps_url: form.google_maps_url.trim() || null,
      estimated_cost: cost,
      currency: form.currency.trim().toUpperCase() || "JPY",
      notes: form.notes.trim() || null,
      status: form.status,
      updated_at: new Date().toISOString(),
    };

    let error;

    if (editingId) {
      const result = await supabase
        .from("trip_research")
        .update(payload)
        .eq("id", editingId)
        .eq("user_id", userId);

      error = result.error;
    } else {
      const result = await supabase
        .from("trip_research")
        .insert(payload);

      error = result.error;
    }

    if (error) {
      setMessage(error.message);
      setMessageType("error");
    } else {
      setMessage(editingId ? "Item updated!" : "Item added!");
      setMessageType("success");
      setShowForm(false);
      setEditingId("");
      setForm(emptyForm);
      await loadItems(selectedTripId, userId);
    }

    setSaving(false);
  }

  async function handleDelete(item: ResearchItem) {
    const confirmed = window.confirm(
      `Delete "${item.title}"?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("trip_research")
      .delete()
      .eq("id", item.id)
      .eq("user_id", userId);

    if (error) {
      setMessage(error.message);
      setMessageType("error");
    } else {
      setMessage("Item deleted.");
      setMessageType("success");
      await loadItems(selectedTripId, userId);
    }
  }

  async function updateStatus(item: ResearchItem, status: string) {
    const { error } = await supabase
      .from("trip_research")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("user_id", userId);

    if (error) {
      setMessage(error.message);
      setMessageType("error");
    } else {
      await loadItems(selectedTripId, userId);
    }
  }

  const filteredItems = items.filter((item) => {
    const matchesType =
      filterType === "all" || item.item_type === filterType;

    const matchesCategory =
      filterCategory === "all" || item.category === filterCategory;

    const searchText = search.toLowerCase();

    const matchesSearch =
      !searchText ||
      item.title.toLowerCase().includes(searchText) ||
      (item.location || "").toLowerCase().includes(searchText) ||
      (item.notes || "").toLowerCase().includes(searchText);

    return matchesType && matchesCategory && matchesSearch;
  });

  const researchCount = items.filter(
    (item) => item.item_type === "research"
  ).length;

  const wishlistCount = items.filter(
    (item) => item.item_type === "wishlist"
  ).length;

  function formatCategory(value: string) {
    return categories.find((item) => item.value === value)?.label || value;
  }

  function formatStatus(value: string) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#F8F6EE",
      padding: "40px 20px",
      color: "#394333",
      fontFamily: "Arial, sans-serif"
    }}>
      <div style={{ maxWidth: "1100px", margin: "0 auto" }}>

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
          Research & Wishlist
        </h1>

        <p style={{
          color: "#85877B",
          marginBottom: "28px"
        }}>
          Keep all your travel ideas and discoveries in one place.
        </p>

        {trips.length > 0 && (
          <section style={{
            background: "#FFFFFF",
            borderRadius: "16px",
            padding: "20px",
            border: "1px solid #EAE8DC",
            marginBottom: "22px"
          }}>
            <label style={{
              display: "block",
              fontSize: "14px",
              fontWeight: 600,
              marginBottom: "8px"
            }}>
              Select Trip
            </label>

            <select
              value={selectedTripId}
              onChange={(e) => {
                setSelectedTripId(e.target.value);
                setShowForm(false);
              }}
              style={{
                width: "100%",
                padding: "12px",
                border: "1px solid #DEDCCF",
                borderRadius: "10px",
                background: "#FFFFFF",
                fontSize: "14px"
              }}
            >
              {trips.map((trip) => (
                <option key={trip.id} value={trip.id}>
                  {trip.name}
                  {trip.destination ? ` — ${trip.destination}` : ""}
                </option>
              ))}
            </select>
          </section>
        )}

        {trips.length === 0 && !loading && (
          <section style={{
            background: "#FFFFFF",
            borderRadius: "16px",
            padding: "24px",
            marginBottom: "22px"
          }}>
            No trips available. Please create a trip first.
          </section>
        )}

        {trips.length > 0 && (
          <>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: "14px",
              marginBottom: "22px"
            }}>
              <div style={{
                background: "#FFFFFF",
                borderRadius: "16px",
                padding: "20px",
                border: "1px solid #EAE8DC"
              }}>
                <div style={{ color: "#85877B", fontSize: "13px" }}>
                  Total Saved
                </div>
                <div style={{ fontSize: "28px", fontWeight: 700, marginTop: "6px" }}>
                  {items.length}
                </div>
              </div>

              <div style={{
                background: "#FFFFFF",
                borderRadius: "16px",
                padding: "20px",
                border: "1px solid #EAE8DC"
              }}>
                <div style={{ color: "#85877B", fontSize: "13px" }}>
                  Research
                </div>
                <div style={{ fontSize: "28px", fontWeight: 700, marginTop: "6px" }}>
                  {researchCount}
                </div>
              </div>

              <div style={{
                background: "#FFFFFF",
                borderRadius: "16px",
                padding: "20px",
                border: "1px solid #EAE8DC"
              }}>
                <div style={{ color: "#85877B", fontSize: "13px" }}>
                  Wishlist
                </div>
                <div style={{ fontSize: "28px", fontWeight: 700, marginTop: "6px" }}>
                  {wishlistCount}
                </div>
              </div>
            </div>

            <div style={{
              display: "flex",
              gap: "10px",
              flexWrap: "wrap",
              marginBottom: "22px"
            }}>
              <button
                onClick={() => openNewForm("research")}
                style={{
                  padding: "12px 18px",
                  background: "#71845E",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "10px",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                + Add Research
              </button>

              <button
                onClick={() => openNewForm("wishlist")}
                style={{
                  padding: "12px 18px",
                  background: "#D6A85F",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "10px",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                + Add to Wishlist
              </button>
            </div>

            {showForm && (
              <section style={{
                background: "#FFFFFF",
                borderRadius: "18px",
                padding: "24px",
                border: "1px solid #EAE8DC",
                marginBottom: "24px"
              }}>
                <h2 style={{ fontSize: "20px", marginTop: 0 }}>
                  {editingId ? "Edit Item" : "Add New Item"}
                </h2>

                <form onSubmit={handleSave}>
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "15px"
                  }}>
                    <div>
                      <label style={labelStyle}>Title *</label>
                      <input
                        required
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="e.g. Universal Studios Japan"
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Type</label>
                      <select
                        value={form.item_type}
                        onChange={(e) => setForm({ ...form, item_type: e.target.value })}
                        style={inputStyle}
                      >
                        <option value="research">Research</option>
                        <option value="wishlist">Wishlist</option>
                      </select>
                    </div>

                    <div>
                      <label style={labelStyle}>Category</label>
                      <select
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                        style={inputStyle}
                      >
                        {categories.map((category) => (
                          <option key={category.value} value={category.value}>
                            {category.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={labelStyle}>Location</label>
                      <input
                        value={form.location}
                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                        placeholder="e.g. Osaka"
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Address</label>
                      <input
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="Full address"
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Website URL</label>
                      <input
                        type="url"
                        value={form.website_url}
                        onChange={(e) => setForm({ ...form, website_url: e.target.value })}
                        placeholder="https://..."
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Google Maps URL</label>
                      <input
                        type="url"
                        value={form.google_maps_url}
                        onChange={(e) => setForm({ ...form, google_maps_url: e.target.value })}
                        placeholder="https://maps.google.com/..."
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Estimated Cost</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.estimated_cost}
                        onChange={(e) => setForm({ ...form, estimated_cost: e.target.value })}
                        placeholder="0.00"
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Currency</label>
                      <input
                        value={form.currency}
                        onChange={(e) => setForm({ ...form, currency: e.target.value })}
                        placeholder="JPY"
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Status</label>
                      <select
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                        style={inputStyle}
                      >
                        <option value="saved">Saved</option>
                        <option value="interested">Interested</option>
                        <option value="visited">Visited</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ marginTop: "15px" }}>
                    <label style={labelStyle}>Notes</label>
                    <textarea
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      rows={4}
                      placeholder="Add your research, ideas, reminders..."
                      style={{
                        ...inputStyle,
                        resize: "vertical"
                      }}
                    />
                  </div>

                  <div style={{
                    display: "flex",
                    gap: "10px",
                    marginTop: "20px",
                    flexWrap: "wrap"
                  }}>
                    <button
                      type="submit"
                      disabled={saving}
                      style={{
                        padding: "12px 20px",
                        border: "none",
                        borderRadius: "10px",
                        background: "#71845E",
                        color: "#FFFFFF",
                        fontWeight: 600,
                        cursor: "pointer"
                      }}
                    >
                      {saving ? "Saving..." : "Save Item"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setEditingId("");
                      }}
                      style={{
                        padding: "12px 20px",
                        border: "1px solid #DEDCCF",
                        borderRadius: "10px",
                        background: "#FFFFFF",
                        color: "#394333",
                        cursor: "pointer"
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section style={{
              background: "#FFFFFF",
              borderRadius: "18px",
              padding: "22px",
              border: "1px solid #EAE8DC",
              marginBottom: "24px"
            }}>
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "12px"
              }}>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, location or notes..."
                  style={inputStyle}
                />

                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  style={inputStyle}
                >
                  <option value="all">All Types</option>
                  <option value="research">Research</option>
                  <option value="wishlist">Wishlist</option>
                </select>

                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  style={inputStyle}
                >
                  <option value="all">All Categories</option>
                  {categories.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            <section>
              <h2 style={{ fontSize: "20px", marginBottom: "16px" }}>
                Your Saved Items ({filteredItems.length})
              </h2>

              {loading && (
                <p style={{ color: "#85877B" }}>Loading items...</p>
              )}

              {!loading && filteredItems.length === 0 && (
                <div style={{
                  background: "#FFFFFF",
                  borderRadius: "16px",
                  padding: "35px 20px",
                  textAlign: "center",
                  border: "1px solid #EAE8DC",
                  color: "#85877B"
                }}>
                  No items found. Start saving your travel ideas!
                </div>
              )}

              {!loading && filteredItems.map((item) => (
                <article key={item.id} style={{
                  background: "#FFFFFF",
                  borderRadius: "16px",
                  padding: "22px",
                  border: "1px solid #EAE8DC",
                  marginBottom: "14px"
                }}>
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: "12px"
                  }}>
                    <div style={{ flex: "1 1 250px" }}>
                      <div style={{
                        display: "flex",
                        gap: "8px",
                        flexWrap: "wrap",
                        marginBottom: "10px"
                      }}>
                        <span style={tagStyle}>
                          {item.item_type === "wishlist" ? "Wishlist" : "Research"}
                        </span>
                        <span style={tagStyle}>
                          {formatCategory(item.category)}
                        </span>
                        <span style={tagStyle}>
                          {formatStatus(item.status)}
                        </span>
                      </div>

                      <h3 style={{
                        fontSize: "19px",
                        margin: "0 0 8px"
                      }}>
                        {item.title}
                      </h3>

                      {item.location && (
                        <p style={detailStyle}>📍 {item.location}</p>
                      )}

                      {item.address && (
                        <p style={detailStyle}>Address: {item.address}</p>
                      )}

                      {item.estimated_cost !== null && (
                        <p style={detailStyle}>
                          Estimated Cost: {item.currency}{" "}
                          {Number(item.estimated_cost).toLocaleString()}
                        </p>
                      )}

                      {item.notes && (
                        <p style={{
                          color: "#77796E",
                          fontSize: "14px",
                          lineHeight: 1.6,
                          whiteSpace: "pre-wrap",
                          marginTop: "12px"
                        }}>
                          {item.notes}
                        </p>
                      )}

                      <div style={{
                        display: "flex",
                        gap: "14px",
                        flexWrap: "wrap",
                        marginTop: "14px"
                      }}>
                        {item.website_url && (
                          <a
                            href={item.website_url}
                            target="_blank"
                            rel="noreferrer"
                            style={linkStyle}
                          >
                            Visit Website ↗
                          </a>
                        )}

                        {item.google_maps_url && (
                          <a
                            href={item.google_maps_url}
                            target="_blank"
                            rel="noreferrer"
                            style={linkStyle}
                          >
                            Open Google Maps ↗
                          </a>
                        )}
                      </div>
                    </div>

                    <div style={{
                      display: "flex",
                      gap: "8px",
                      flexWrap: "wrap"
                    }}>
                      <button
                        onClick={() => openEditForm(item)}
                        style={smallButtonStyle}
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(item)}
                        style={{
                          ...smallButtonStyle,
                          color: "#B45353"
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginTop: "18px",
                    paddingTop: "14px",
                    borderTop: "1px solid #F0EFE8"
                  }}>
                    <span style={{
                      fontSize: "12px",
                      color: "#85877B"
                    }}>
                      Update Status:
                    </span>

                    <select
                      value={item.status}
                      onChange={(e) => updateStatus(item, e.target.value)}
                      style={{
                        padding: "7px 10px",
                        border: "1px solid #DEDCCF",
                        borderRadius: "8px",
                        background: "#FFFFFF",
                        color: "#394333",
                        fontSize: "12px"
                      }}
                    >
                      <option value="saved">Saved</option>
                      <option value="interested">Interested</option>
                      <option value="visited">Visited</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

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

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "13px",
  fontWeight: 600,
  marginBottom: "7px",
  color: "#55594D"
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 13px",
  border: "1px solid #DEDCCF",
  borderRadius: "9px",
  fontSize: "14px",
  background: "#FFFFFF",
  color: "#394333"
};

const tagStyle: React.CSSProperties = {
  display: "inline-block",
  background: "#EEF2E8",
  color: "#71845E",
  padding: "5px 9px",
  borderRadius: "20px",
  fontSize: "11px",
  fontWeight: 600
};

const detailStyle: React.CSSProperties = {
  color: "#77796E",
  fontSize: "13px",
  margin: "5px 0"
};

const linkStyle: React.CSSProperties = {
  color: "#71845E",
  fontSize: "13px",
  textDecoration: "none",
  fontWeight: 600
};

const smallButtonStyle: React.CSSProperties = {
  padding: "8px 12px",
  border: "1px solid #DEDCCF",
  borderRadius: "8px",
  background: "#FFFFFF",
  color: "#394333",
  fontSize: "12px",
  fontWeight: 600,
  cursor: "pointer"
};
