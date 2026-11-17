
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../utils/supabase/client";

const CATEGORIES = [
  "Documents & Money",
  "Electronics",
  "Clothing",
  "Toiletries & Skincare",
  "Medication & Personal Care",
  "Travel Essentials",
  "Miscellaneous",
];

type TemplateItem = {
  id: string;
  category: string;
  item_name: string;
  default_quantity: number;
  notes: string | null;
  sort_order: number;
};

type PersonalItem = {
  id: string;
  trip_id: string;
  user_id: string;
  template_item_id: string | null;
  category: string;
  item_name: string;
  quantity: number;
  notes: string | null;
  is_packed: boolean;
  sort_order: number;
};

type ItemForm = {
  category: string;
  item_name: string;
  quantity: string;
  notes: string;
};

const EMPTY_FORM: ItemForm = {
  category: "Documents & Money",
  item_name: "",
  quantity: "1",
  notes: "",
};

export default function TripPackingPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams();
  const tripId = params.tripId as string;

  const [tripName, setTripName] = useState("");
  const [userId, setUserId] = useState("");
  const [items, setItems] = useState<PersonalItem[]>([]);
  const [masterItems, setMasterItems] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [expanded, setExpanded] = useState<string[]>(CATEGORIES);
  const [masterExpanded, setMasterExpanded] = useState<string[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ItemForm>(EMPTY_FORM);

  async function loadPage() {
    setLoading(true);
    setError("");
    setSuccess("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Please log in again.");
      setLoading(false);
      return;
    }

    setUserId(user.id);

    const { data: trip, error: tripError } = await supabase
      .from("trips")
      .select("name")
      .eq("id", tripId)
      .single();

    if (tripError) {
      setError(tripError.message);
      setLoading(false);
      return;
    }

    setTripName(trip.name);

    const { data: template, error: templateError } = await supabase
      .from("packing_templates")
      .select("id")
      .eq("name", "My Master Travel Checklist")
      .single();

    if (templateError) {
      setError(templateError.message);
      setLoading(false);
      return;
    }

    const { data: masterData, error: masterError } = await supabase
      .from("packing_template_items")
      .select("id, category, item_name, default_quantity, notes, sort_order")
      .eq("template_id", template.id)
      .order("sort_order");

    if (masterError) {
      setError(masterError.message);
      setLoading(false);
      return;
    }

    setMasterItems((masterData ?? []) as TemplateItem[]);

    const { data: personalData, error: personalError } = await supabase
      .from("personal_trip_packing_items")
      .select("*")
      .eq("trip_id", tripId)
      .eq("user_id", user.id)
      .order("category")
      .order("sort_order")
      .order("created_at");

    if (personalError) {
      setError(personalError.message);
      setLoading(false);
      return;
    }

    setItems((personalData ?? []) as PersonalItem[]);
    setLoading(false);
  }

  useEffect(() => {
    if (tripId) loadPage();
  }, [tripId]);

  function openAddForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function openEditForm(item: PersonalItem) {
    setEditingId(item.id);
    setForm({
      category: item.category,
      item_name: item.item_name,
      quantity: String(item.quantity),
      notes: item.notes ?? "",
    });
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function closeForm() {
    if (saving) return;
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function saveItem() {
    const name = form.item_name.trim();
    const quantity = Number(form.quantity);

    if (!name) {
      setError("Please enter an item name.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("Quantity must be a whole number of at least 1.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    if (editingId) {
      const { error: updateError } = await supabase
        .from("personal_trip_packing_items")
        .update({
          category: form.category,
          item_name: name,
          quantity,
          notes: form.notes.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingId)
        .eq("trip_id", tripId)
        .eq("user_id", userId);

      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }

      setSuccess("Item updated successfully.");
    } else {
      const { error: insertError } = await supabase
        .from("personal_trip_packing_items")
        .insert({
          trip_id: tripId,
          user_id: userId,
          category: form.category,
          item_name: name,
          quantity,
          notes: form.notes.trim() || null,
          is_packed: false,
          sort_order: items.length + 1,
        });

      if (insertError) {
        setError(insertError.message);
        setSaving(false);
        return;
      }

      setSuccess("Item added successfully.");
    }

    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSaving(false);
    await loadPage();
  }

  async function togglePacked(item: PersonalItem) {
    setError("");

    const { error: updateError } = await supabase
      .from("personal_trip_packing_items")
      .update({
        is_packed: !item.is_packed,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("user_id", userId)
      .eq("trip_id", tripId);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id
          ? { ...entry, is_packed: !item.is_packed }
          : entry
      )
    );
  }

  async function deleteItem(item: PersonalItem) {
    if (!window.confirm(`Delete "${item.item_name}" from your list?`)) {
      return;
    }

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("personal_trip_packing_items")
      .delete()
      .eq("id", item.id)
      .eq("user_id", userId)
      .eq("trip_id", tripId);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setItems((current) => current.filter((entry) => entry.id !== item.id));
    setSuccess("Item deleted.");
  }

  async function copyMasterChecklist() {
    if (masterItems.length === 0) {
      setError("The Master Checklist is empty.");
      return;
    }

    const confirmed = window.confirm(
      "Copy all Master Checklist items into your Personal Packing List? Existing items will not be duplicated."
    );

    if (!confirmed) return;

    setCopying(true);
    setError("");
    setSuccess("");

    const existingTemplateIds = new Set(
      items
        .map((item) => item.template_item_id)
        .filter((id): id is string => Boolean(id))
    );

    const newItems = masterItems
      .filter((item) => !existingTemplateIds.has(item.id))
      .map((item) => ({
        trip_id: tripId,
        user_id: userId,
        template_item_id: item.id,
        category: item.category,
        item_name: item.item_name,
        quantity: item.default_quantity,
        notes: item.notes,
        is_packed: false,
        sort_order: item.sort_order,
      }));

    if (newItems.length === 0) {
      setSuccess("All Master Checklist items are already in your list.");
      setCopying(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("personal_trip_packing_items")
      .insert(newItems);

    if (insertError) {
      setError(insertError.message);
      setCopying(false);
      return;
    }

    setCopying(false);
    setSuccess(`${newItems.length} items copied to your Personal Packing List.`);
    await loadPage();
  }

  function toggleCategory(category: string) {
    setExpanded((current) =>
      current.includes(category)
        ? current.filter((value) => value !== category)
        : [...current, category]
    );
  }

  function toggleMasterCategory(category: string) {
    setMasterExpanded((current) =>
      current.includes(category)
        ? current.filter((value) => value !== category)
        : [...current, category]
    );
  }

  const packedCount = items.filter((item) => item.is_packed).length;
  const completion = items.length
    ? Math.round((packedCount / items.length) * 100)
    : 0;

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
    padding: "11px 16px",
    background: "#71845E",
    color: "white",
    fontWeight: 600,
    cursor: "pointer",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px",
    border: "1px solid #E5E3D8",
    borderRadius: "8px",
    background: "white",
    color: "#394333",
    fontSize: "14px",
  };

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: "1050px", margin: "0 auto" }}>
        <button
          onClick={() => (window.location.href = "/")}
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
          }}
        >
          ✈ FAMILY TRAVEL HUB
        </p>

        <h1 style={{ fontSize: "30px", marginBottom: "6px" }}>
          {tripName || "Trip"} Packing List
        </h1>

        <p style={{ color: "#85877B", marginTop: 0 }}>
          Your own packing list for this trip.
        </p>

        {error && !showForm && (
          <div
            style={{
              background: "#FCEBE7",
              color: "#A34E42",
              padding: "12px 16px",
              borderRadius: "10px",
              margin: "18px 0",
            }}
          >
            {error}
          </div>
        )}

        {success && (
          <div
            style={{
              background: "#EAF1E5",
              color: "#536448",
              padding: "12px 16px",
              borderRadius: "10px",
              margin: "18px 0",
            }}
          >
            {success}
          </div>
        )}

        {loading ? (
          <p>Loading packing list...</p>
        ) : (
          <>
            <section
              style={{
                background: "white",
                border: "1px solid #EAE8DC",
                borderRadius: "15px",
                padding: "20px",
                margin: "22px 0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "15px",
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <div>
                  <strong>My Personal Packing List</strong>
                  <p
                    style={{
                      color: "#85877B",
                      fontSize: "13px",
                      margin: "6px 0 0",
                    }}
                  >
                    {items.length} items · {packedCount} packed
                  </p>
                </div>

                <button style={buttonStyle} onClick={openAddForm}>
                  ＋ Add Item
                </button>
              </div>

              <div
                style={{
                  background: "#EAECE3",
                  height: "10px",
                  borderRadius: "20px",
                  overflow: "hidden",
                  margin: "15px 0 8px",
                }}
              >
                <div
                  style={{
                    background: "#71845E",
                    height: "100%",
                    width: `${completion}%`,
                    borderRadius: "20px",
                    transition: "width 0.2s",
                  }}
                />
              </div>

              <p
                style={{
                  color: "#85877B",
                  fontSize: "12px",
                  margin: 0,
                }}
              >
                {completion}% completed · Only you can manage this list.
              </p>
            </section>

            {items.length === 0 ? (
              <div
                style={{
                  background: "white",
                  borderRadius: "15px",
                  padding: "40px 20px",
                  textAlign: "center",
                  marginBottom: "20px",
                }}
              >
                <div style={{ fontSize: "42px" }}>🧳</div>
                <h2>Your personal list is empty</h2>
                <p style={{ color: "#85877B" }}>
                  Add your own items or copy items from the Master Checklist below.
                </p>
              </div>
            ) : (
              CATEGORIES.map((category) => {
                const categoryItems = items.filter(
                  (item) => item.category === category
                );

                if (categoryItems.length === 0) return null;

                return (
                  <section
                    key={category}
                    style={{
                      background: "white",
                      border: "1px solid #EAE8DC",
                      borderRadius: "15px",
                      marginBottom: "13px",
                      overflow: "hidden",
                    }}
                  >
                    <button
                      onClick={() => toggleCategory(category)}
                      style={{
                        width: "100%",
                        padding: "17px",
                        border: "none",
                        background: "#FDFCF8",
                        color: "#394333",
                        fontWeight: 700,
                        fontSize: "15px",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      {category} ({categoryItems.length})
                      <span style={{ float: "right" }}>
                        {expanded.includes(category) ? "−" : "+"}
                      </span>
                    </button>

                    {expanded.includes(category) && (
                      <div style={{ padding: "5px 17px 12px" }}>
                        {categoryItems.map((item) => (
                          <div
                            key={item.id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "10px",
                              padding: "12px 0",
                              borderBottom: "1px solid #F0EFE8",
                              flexWrap: "wrap",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                flex: 1,
                                minWidth: "150px",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={item.is_packed}
                                onChange={() => togglePacked(item)}
                                style={{
                                  width: "18px",
                                  height: "18px",
                                  accentColor: "#71845E",
                                }}
                              />

                              <div>
                                <div
                                  style={{
                                    fontSize: "14px",
                                    fontWeight: 600,
                                    textDecoration: item.is_packed
                                      ? "line-through"
                                      : "none",
                                    color: item.is_packed
                                      ? "#9A9A83"
                                      : "#394333",
                                  }}
                                >
                                  {item.item_name}
                                  {item.quantity > 1
                                    ? ` × ${item.quantity}`
                                    : ""}
                                </div>

                                {item.notes && (
                                  <div
                                    style={{
                                      color: "#9A9A83",
                                      fontSize: "12px",
                                      marginTop: "4px",
                                    }}
                                  >
                                    {item.notes}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div
                              style={{
                                display: "flex",
                                gap: "7px",
                                alignItems: "center",
                              }}
                            >
                              <button
                                onClick={() => openEditForm(item)}
                                style={{
                                  border: "1px solid #DDE2D2",
                                  background: "white",
                                  color: "#536448",
                                  borderRadius: "8px",
                                  padding: "7px 10px",
                                  cursor: "pointer",
                                }}
                              >
                                Edit
                              </button>

                              <button
                                onClick={() => deleteItem(item)}
                                style={{
                                  border: "none",
                                  background: "#F8EAE6",
                                  color: "#A34E42",
                                  borderRadius: "8px",
                                  padding: "7px 10px",
                                  cursor: "pointer",
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })
            )}

            <section
              style={{
                background: "white",
                border: "1px solid #EAE8DC",
                borderRadius: "15px",
                padding: "20px",
                marginTop: "30px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <strong>Master Packing Checklist</strong>
                  <p
                    style={{
                      color: "#85877B",
                      fontSize: "13px",
                      margin: "6px 0 0",
                    }}
                  >
                    A shared reference for everyone. Copy items you need into your own list.
                  </p>
                </div>

                <button
                  style={buttonStyle}
                  onClick={copyMasterChecklist}
                  disabled={copying}
                >
                  {copying ? "Copying..." : "＋ Copy All to My List"}
                </button>
              </div>

              <div style={{ marginTop: "18px" }}>
                {CATEGORIES.map((category) => {
                  const categoryItems = masterItems.filter(
                    (item) => item.category === category
                  );

                  if (categoryItems.length === 0) return null;

                  return (
                    <div
                      key={category}
                      style={{
                        borderTop: "1px solid #F0EFE8",
                      }}
                    >
                      <button
                        onClick={() => toggleMasterCategory(category)}
                        style={{
                          width: "100%",
                          padding: "13px 0",
                          border: "none",
                          background: "white",
                          color: "#536448",
                          fontWeight: 600,
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        {category} ({categoryItems.length})
                        <span style={{ float: "right" }}>
                          {masterExpanded.includes(category) ? "−" : "+"}
                        </span>
                      </button>

                      {masterExpanded.includes(category) && (
                        <div style={{ padding: "0 0 12px 10px" }}>
                          {categoryItems.map((item) => (
                            <div
                              key={item.id}
                              style={{
                                padding: "7px 0",
                                fontSize: "13px",
                                color: "#6F7568",
                              }}
                            >
                              {item.item_name}
                              {item.default_quantity > 1
                                ? ` × ${item.default_quantity}`
                                : ""}
                              {item.notes && (
                                <span style={{ color: "#A3A394" }}>
                                  {" "}
                                  · {item.notes}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <p
                style={{
                  color: "#9A9A83",
                  fontSize: "12px",
                  marginBottom: 0,
                }}
              >
                {masterItems.length} reference items · This shared checklist is read-only here.
              </p>
            </section>
          </>
        )}
      </div>

      {showForm && (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(35, 42, 32, 0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "18px",
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="packing-modal-title"
            style={{
              width: "100%",
              maxWidth: "480px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#FFFFFF",
              border: "1px solid #EAE8DC",
              borderRadius: "18px",
              padding: "24px",
              boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "20px",
              }}
            >
              <div>
                <p
                  style={{
                    color: "#9A9A83",
                    fontSize: "11px",
                    letterSpacing: "1.5px",
                    margin: "0 0 5px",
                  }}
                >
                  PERSONAL PACKING LIST
                </p>
                <h2
                  id="packing-modal-title"
                  style={{ fontSize: "21px", margin: 0, color: "#394333" }}
                >
                  {editingId ? "Edit Item" : "Add New Item"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close"
                style={{
                  width: "34px",
                  height: "34px",
                  border: "1px solid #E5E3D8",
                  borderRadius: "50%",
                  background: "#FDFCF8",
                  color: "#536448",
                  fontSize: "20px",
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>

            {error && (
              <div
                style={{
                  background: "#FCEBE7",
                  color: "#A34E42",
                  padding: "11px 13px",
                  borderRadius: "9px",
                  fontSize: "13px",
                  marginBottom: "15px",
                }}
              >
                {error}
              </div>
            )}

            <div style={{ display: "grid", gap: "15px" }}>
              <label>
                <span style={{ fontSize: "13px", fontWeight: 600 }}>
                  Item Name
                </span>
                <input
                  autoFocus
                  style={{ ...inputStyle, marginTop: "6px" }}
                  value={form.item_name}
                  onChange={(e) =>
                    setForm({ ...form, item_name: e.target.value })
                  }
                  placeholder="e.g. Passport"
                />
              </label>

              <label>
                <span style={{ fontSize: "13px", fontWeight: 600 }}>
                  Category
                </span>
                <select
                  style={{ ...inputStyle, marginTop: "6px" }}
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span style={{ fontSize: "13px", fontWeight: 600 }}>
                  Quantity
                </span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  style={{ ...inputStyle, marginTop: "6px" }}
                  value={form.quantity}
                  onChange={(e) =>
                    setForm({ ...form, quantity: e.target.value })
                  }
                />
              </label>

              <label>
                <span style={{ fontSize: "13px", fontWeight: 600 }}>
                  Notes (optional)
                </span>
                <textarea
                  style={{
                    ...inputStyle,
                    marginTop: "6px",
                    minHeight: "85px",
                    resize: "vertical",
                  }}
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  placeholder="Any reminders..."
                />
              </label>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "9px",
                  marginTop: "5px",
                }}
              >
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  style={{
                    border: "1px solid #DDE2D2",
                    borderRadius: "10px",
                    padding: "11px 16px",
                    background: "white",
                    color: "#536448",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  style={{
                    ...buttonStyle,
                    opacity: saving ? 0.7 : 1,
                  }}
                  onClick={saveItem}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Item"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
