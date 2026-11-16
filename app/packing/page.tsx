
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";

const CATEGORIES = [
  "Documents & Money",
  "Electronics",
  "Clothing",
  "Toiletries & Skincare",
  "Medication & Personal Care",
  "Travel Essentials",
  "Miscellaneous",
] as const;

type Category = (typeof CATEGORIES)[number];

type PackingItem = {
  id: string;
  template_id: string;
  category: Category;
  item_name: string;
  default_quantity: number;
  notes: string | null;
  sort_order: number;
};

const emptyForm = {
  item_name: "",
  category: "Documents & Money" as Category,
  default_quantity: "1",
  notes: "",
};

const categoryIcons: Record<Category, string> = {
  "Documents & Money": "🛂",
  Electronics: "🔌",
  Clothing: "👕",
  "Toiletries & Skincare": "🧴",
  "Medication & Personal Care": "💊",
  "Travel Essentials": "🧳",
  Miscellaneous: "✨",
};

export default function PackingPage() {
  const supabase = useMemo(() => createClient(), []);

  const [items, setItems] = useState<PackingItem[]>([]);
  const [role, setRole] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [expandedCategories, setExpandedCategories] = useState<string[]>(
    [...CATEGORIES]
  );

  const isAdmin = role === "admin";

  async function loadItems() {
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

    const { data: template, error: templateError } = await supabase
      .from("packing_templates")
      .select("id")
      .eq("name", "My Master Travel Checklist")
      .single();

    if (templateError || !template) {
      setError(
        templateError?.message || "Master Packing Checklist was not found."
      );
      setLoading(false);
      return;
    }

    setTemplateId(template.id);

    const { data, error: itemsError } = await supabase
      .from("packing_template_items")
      .select("*")
      .eq("template_id", template.id)
      .order("sort_order", { ascending: true });

    if (itemsError) {
      setError(itemsError.message);
    } else {
      setItems((data ?? []) as PackingItem[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadItems();
  }, []);

  function openAddForm(category?: Category) {
    setEditingId(null);
    setForm({
      ...emptyForm,
      category: category ?? "Documents & Money",
    });
    setError("");
    setShowForm(true);
  }

  function openEditForm(item: PackingItem) {
    setEditingId(item.id);
    setForm({
      item_name: item.item_name,
      category: item.category,
      default_quantity: String(item.default_quantity),
      notes: item.notes ?? "",
    });
    setError("");
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!form.item_name.trim()) {
      setError("Please enter an item name.");
      return;
    }

    const quantity = Number(form.default_quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("Quantity must be at least 1.");
      return;
    }

    if (!templateId) {
      setError("Checklist template not found. Please refresh the page.");
      return;
    }

    setSaving(true);

    const itemData = {
      category: form.category,
      item_name: form.item_name.trim(),
      default_quantity: quantity,
      notes: form.notes.trim() || null,
    };

    let result;

    if (editingId) {
      result = await supabase
        .from("packing_template_items")
        .update(itemData)
        .eq("id", editingId)
        .eq("template_id", templateId);
    } else {
      const { data: existing } = await supabase
        .from("packing_template_items")
        .select("id")
        .eq("template_id", templateId)
        .ilike("item_name", form.item_name.trim());

      if (existing && existing.length > 0) {
        setError("This item already exists in your master checklist.");
        setSaving(false);
        return;
      }

      const categoryItems = items.filter(
        (item) => item.category === form.category
      );

      result = await supabase
        .from("packing_template_items")
        .insert({
          ...itemData,
          template_id: templateId,
          sort_order: categoryItems.length + 1,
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
    await loadItems();
  }

  async function handleDelete(item: PackingItem) {
    const confirmed = window.confirm(
      `Delete "${item.item_name}" from your Master Checklist?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("packing_template_items")
      .delete()
      .eq("id", item.id)
      .eq("template_id", templateId);

    if (error) {
      setError(error.message);
      return;
    }

    await loadItems();
  }

  function toggleCategory(category: string) {
    setExpandedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    );
  }

  const filteredItems = items.filter((item) =>
    item.item_name.toLowerCase().includes(search.toLowerCase()) ||
    item.category.toLowerCase().includes(search.toLowerCase())
  );

  const totalItems = items.length;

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
      <div style={{ maxWidth: "1050px", margin: "0 auto" }}>
               <header style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
          flexWrap: "wrap",
          marginBottom: "28px",
        }}>
          <div>
            <button
              onClick={() => window.location.href = "/"}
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

            <p style={{
              color: "#9A9A83",
              fontSize: "12px",
              letterSpacing: "2px",
              margin: "0 0 8px",
            }}>
              ✈ FAMILY TRAVEL HUB
            </p>
            <h1 style={{ fontSize: "32px", margin: 0 }}>
              Master Packing Checklist
            </h1>
            <p style={{ color: "#85877B", marginTop: "9px" }}>
              Your reusable packing list for every family adventure.
            </p>
          </div>

          {isAdmin && (
            <button style={buttonStyle} onClick={() => openAddForm()}>
              + Add New Item
            </button>
          )}
        </header>

        <section style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "12px",
          marginBottom: "22px",
        }}>
          <div style={{
            background: "#FFFFFF",
            border: "1px solid #EAE8DC",
            borderRadius: "14px",
            padding: "17px",
          }}>
            <p style={{ color: "#85877B", fontSize: "12px", margin: 0 }}>
              TOTAL ITEMS
            </p>
            <h2 style={{ fontSize: "27px", margin: "7px 0 0" }}>
              {totalItems}
            </h2>
          </div>

          <div style={{
            background: "#FFFFFF",
            border: "1px solid #EAE8DC",
            borderRadius: "14px",
            padding: "17px",
          }}>
            <p style={{ color: "#85877B", fontSize: "12px", margin: 0 }}>
              CATEGORIES
            </p>
            <h2 style={{ fontSize: "27px", margin: "7px 0 0" }}>
              {CATEGORIES.length}
            </h2>
          </div>

          <div style={{
            background: "#FFFFFF",
            border: "1px solid #EAE8DC",
            borderRadius: "14px",
            padding: "17px",
          }}>
            <p style={{ color: "#85877B", fontSize: "12px", margin: 0 }}>
              CHECKLIST TYPE
            </p>
            <h2 style={{ fontSize: "18px", margin: "10px 0 0" }}>
              Reusable
            </h2>
          </div>
        </section>

        <input
          style={{
            ...inputStyle,
            marginTop: 0,
            marginBottom: "20px",
            padding: "14px",
          }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Search packing items or categories..."
        />

        {error && (
          <div style={{
            background: "#FCEBE7",
            color: "#A34E42",
            padding: "12px 16px",
            borderRadius: "10px",
            marginBottom: "18px",
          }}>
            {error}
          </div>
        )}

        {loading ? (
          <p>Loading your master checklist...</p>
        ) : (
          <div style={{ display: "grid", gap: "13px" }}>
            {CATEGORIES.map((category) => {
              const categoryItems = filteredItems.filter(
                (item) => item.category === category
              );

              if (search && categoryItems.length === 0) return null;

              const expanded = expandedCategories.includes(category);

              return (
                <section key={category} style={{
                  background: "#FFFFFF",
                  border: "1px solid #EAE8DC",
                  borderRadius: "15px",
                  overflow: "hidden",
                }}>
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    padding: "17px 19px",
                    background: "#FDFCF8",
                  }}>
                    <button
                      onClick={() => toggleCategory(category)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "11px",
                        flex: 1,
                        border: "none",
                        background: "transparent",
                        color: "#394333",
                        cursor: "pointer",
                        textAlign: "left",
                        fontSize: "16px",
                        fontWeight: 700,
                      }}
                    >
                      <span style={{ fontSize: "21px" }}>
                        {categoryIcons[category]}
                      </span>
                      {category}
                      <span style={{
                        background: "#E9EDDF",
                        color: "#71845E",
                        borderRadius: "20px",
                        padding: "3px 9px",
                        fontSize: "11px",
                      }}>
                        {categoryItems.length}
                      </span>
                      <span style={{ color: "#9A9A83", marginLeft: "auto" }}>
                        {expanded ? "−" : "+"}
                      </span>
                    </button>

                    {isAdmin && (
                      <button
                        onClick={() => openAddForm(category)}
                        style={{
                          border: "none",
                          background: "#E9EDDF",
                          color: "#536448",
                          borderRadius: "8px",
                          padding: "7px 11px",
                          cursor: "pointer",
                          fontWeight: 600,
                        }}
                      >
                        + Add
                      </button>
                    )}
                  </div>

                  {expanded && (
                    <div style={{ padding: "4px 19px 13px" }}>
                      {categoryItems.length === 0 ? (
                        <p style={{
                          color: "#9A9A83",
                          fontSize: "13px",
                          padding: "8px 0",
                        }}>
                          No items in this category yet.
                        </p>
                      ) : (
                        categoryItems.map((item) => (
                          <div key={item.id} style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "12px",
                            padding: "12px 0",
                            borderBottom: "1px solid #F0EFE8",
                          }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{
                                fontSize: "14px",
                                fontWeight: 600,
                                overflowWrap: "anywhere",
                              }}>
                                {item.item_name}
                              </div>
                              <div style={{
                                color: "#9A9A83",
                                fontSize: "12px",
                                marginTop: "4px",
                              }}>
                                Default quantity: {item.default_quantity}
                                {item.notes ? ` · ${item.notes}` : ""}
                              </div>
                            </div>

                            {isAdmin && (
                              <div style={{
                                display: "flex",
                                gap: "7px",
                                flexShrink: 0,
                              }}>
                                <button
                                  onClick={() => openEditForm(item)}
                                  style={{
                                    border: "none",
                                    background: "#E9EDDF",
                                    color: "#536448",
                                    borderRadius: "8px",
                                    padding: "7px 10px",
                                    cursor: "pointer",
                                  }}
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => handleDelete(item)}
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
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {!loading && filteredItems.length === 0 && (
          <div style={{
            background: "white",
            borderRadius: "14px",
            padding: "30px",
            textAlign: "center",
            color: "#85877B",
          }}>
            No matching items found.
          </div>
        )}

        {showForm && (
          <div style={{
            position: "fixed",
            inset: 0,
            background: "rgba(40,45,35,0.45)",
            display: "grid",
            placeItems: "center",
            padding: "16px",
            zIndex: 100,
            overflowY: "auto",
          }}>
            <form
              onSubmit={handleSave}
              style={{
                background: "#FFFFFF",
                borderRadius: "18px",
                padding: "25px",
                width: "100%",
                maxWidth: "480px",
                maxHeight: "90vh",
                overflowY: "auto",
                boxSizing: "border-box",
              }}
            >
              <h2 style={{ marginTop: 0 }}>
                {editingId ? "Edit Packing Item" : "Add Packing Item"}
              </h2>

              <label>
                Item Name *
                <input
                  style={inputStyle}
                  value={form.item_name}
                  onChange={(e) =>
                    setForm({ ...form, item_name: e.target.value })
                  }
                  placeholder="e.g. Camera"
                  required
                  autoFocus
                />
              </label>

              <label style={{ display: "block", marginTop: "16px" }}>
                Category
                <select
                  style={inputStyle}
                  value={form.category}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category: e.target.value as Category,
                    })
                  }
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "block", marginTop: "16px" }}>
                Default Quantity
                <input
                  type="number"
                  min="1"
                  step="1"
                  style={inputStyle}
                  value={form.default_quantity}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      default_quantity: e.target.value,
                    })
                  }
                />
              </label>

              <label style={{ display: "block", marginTop: "16px" }}>
                Notes (Optional)
                <textarea
                  style={{ ...inputStyle, minHeight: "80px" }}
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  placeholder="Any reminders about this item..."
                />
              </label>

              {error && (
                <p style={{ color: "#A34E42", fontSize: "13px" }}>
                  {error}
                </p>
              )}

              <div style={{
                display: "flex",
                gap: "10px",
                marginTop: "22px",
                justifyContent: "flex-end",
              }}>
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
                  style={{
                    ...buttonStyle,
                    opacity: saving ? 0.65 : 1,
                  }}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Add Item"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
