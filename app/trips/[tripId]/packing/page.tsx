
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../utils/supabase/client";

type Profile = {
  id: string;
  full_name: string | null;
  nickname: string | null;
  role: string;
};

type PackingItem = {
  id: string;
  trip_id: string;
  template_item_id: string | null;
  category: string;
  item_name: string;
  quantity: number;
  notes: string | null;
  assigned_to: string | null;
};

type Progress = {
  packing_item_id: string;
  user_id: string;
  is_packed: boolean;
  packed_at: string | null;
};

const CATEGORIES = [
  "Documents & Money",
  "Electronics",
  "Clothing",
  "Toiletries & Skincare",
  "Medication & Personal Care",
  "Travel Essentials",
  "Miscellaneous",
];

export default function TripPackingPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams();
  const tripId = params.tripId as string;

  const [tripName, setTripName] = useState("");
  const [role, setRole] = useState("");
  const [userId, setUserId] = useState("");
  const [items, setItems] = useState<PackingItem[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(true);
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string[]>(CATEGORIES);

  const isAdmin = role === "admin";

  async function loadPage() {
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

    setUserId(user.id);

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

    const { data: packingItems, error: itemsError } = await supabase
      .from("trip_packing_items")
      .select("*")
      .eq("trip_id", tripId)
      .order("category")
      .order("sort_order");

    if (itemsError) {
      setError(itemsError.message);
      setLoading(false);
      return;
    }

    setItems((packingItems ?? []) as PackingItem[]);

    const { data: progressData, error: progressError } = await supabase
      .from("trip_packing_progress")
      .select("*");

    if (progressError) {
      setError(progressError.message);
      setLoading(false);
      return;
    }

    setProgress((progressData ?? []) as Progress[]);

    if (profile?.role === "admin") {
      const { data: profiles, error: membersError } = await supabase
        .from("profiles")
        .select("id, full_name, nickname, role")
        .eq("role", "member")
        .eq("is_active", true)
        .order("nickname");

      if (membersError) {
        setError(membersError.message);
        setLoading(false);
        return;
      }

      setMembers((profiles ?? []) as Profile[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (tripId) loadPage();
  }, [tripId]);

  async function copyMasterChecklist() {
    const confirmed = window.confirm(
      "Copy all Master Checklist items into this trip?"
    );

    if (!confirmed) return;

    setCopying(true);
    setError("");

    const { data: template, error: templateError } = await supabase
      .from("packing_templates")
      .select("id")
      .eq("name", "My Master Travel Checklist")
      .single();

    if (templateError || !template) {
      setError(templateError?.message || "Master template not found.");
      setCopying(false);
      return;
    }

    const { data: templateItems, error: templateItemsError } =
      await supabase
        .from("packing_template_items")
        .select("*")
        .eq("template_id", template.id)
        .order("sort_order");

    if (templateItemsError) {
      setError(templateItemsError.message);
      setCopying(false);
      return;
    }

    const { data: existingItems, error: existingError } = await supabase
      .from("trip_packing_items")
      .select("template_item_id")
      .eq("trip_id", tripId);

    if (existingError) {
      setError(existingError.message);
      setCopying(false);
      return;
    }

    const existingIds = new Set(
      (existingItems ?? []).map((item) => item.template_item_id)
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const newItems = (templateItems ?? [])
      .filter((item) => !existingIds.has(item.id))
      .map((item) => ({
        trip_id: tripId,
        template_item_id: item.id,
        category: item.category,
        item_name: item.item_name,
        quantity: item.default_quantity,
        notes: item.notes,
        assigned_to: null,
        created_by: user?.id,
        sort_order: item.sort_order,
      }));

    if (newItems.length === 0) {
      setError("All Master Checklist items have already been copied.");
      setCopying(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("trip_packing_items")
      .insert(newItems);

    if (insertError) {
      setError(insertError.message);
      setCopying(false);
      return;
    }

    setCopying(false);
    await loadPage();
  }

  async function assignMember(item: PackingItem, memberId: string) {
    setError("");

    const assignedTo = memberId || null;

    const { error: updateError } = await supabase
      .from("trip_packing_items")
      .update({
        assigned_to: assignedTo,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("trip_id", tripId);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    if (assignedTo) {
      const { error: progressError } = await supabase
        .from("trip_packing_progress")
        .upsert(
          {
            packing_item_id: item.id,
            user_id: assignedTo,
            is_packed: false,
            packed_at: null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "packing_item_id,user_id" }
        );

      if (progressError) {
        setError(progressError.message);
      }
    }

    await loadPage();
  }

  async function updateProgress(item: PackingItem, checked: boolean) {
    const { error: updateError } = await supabase
      .from("trip_packing_progress")
      .upsert(
        {
          packing_item_id: item.id,
          user_id: userId,
          is_packed: checked,
          packed_at: checked ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "packing_item_id,user_id" }
      );

    if (updateError) {
      setError(updateError.message);
      return;
    }

    await loadPage();
  }

  async function deleteItem(item: PackingItem) {
    if (!window.confirm(`Delete "${item.item_name}" from this trip?`)) {
      return;
    }

    const { error: deleteError } = await supabase
      .from("trip_packing_items")
      .delete()
      .eq("id", item.id)
      .eq("trip_id", tripId);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    await loadPage();
  }

  function memberName(id: string | null) {
    if (!id) return "Unassigned";

    const member = members.find((person) => person.id === id);

    return member?.nickname || member?.full_name || "Family member";
  }

  function isPacked(item: PackingItem) {
    return progress.some(
      (p) =>
        p.packing_item_id === item.id &&
        p.user_id === userId &&
        p.is_packed
    );
  }

  function toggleCategory(category: string) {
    setExpanded((current) =>
      current.includes(category)
        ? current.filter((c) => c !== category)
        : [...current, category]
    );
  }

  const assignedItems = items.filter((item) => item.assigned_to);
  const packedItems = assignedItems.filter((item) =>
    progress.some(
      (p) =>
        p.packing_item_id === item.id &&
        p.user_id === item.assigned_to &&
        p.is_packed
    )
  );

  const completion = assignedItems.length
    ? Math.round((packedItems.length / assignedItems.length) * 100)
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

  const selectStyle: React.CSSProperties = {
    padding: "8px",
    border: "1px solid #E5E3D8",
    borderRadius: "8px",
    background: "white",
    color: "#394333",
    maxWidth: "155px",
    fontSize: "12px",
  };

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: "1050px", margin: "0 auto" }}>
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
        }}>
          ✈ FAMILY TRAVEL HUB
        </p>

        <h1 style={{ fontSize: "30px", marginBottom: "6px" }}>
          {tripName || "Trip"} Packing List
        </h1>

        <p style={{ color: "#85877B", marginTop: 0 }}>
          Everyone's packing progress, all in one place.
        </p>

        {error && (
          <div style={{
            background: "#FCEBE7",
            color: "#A34E42",
            padding: "12px 16px",
            borderRadius: "10px",
            margin: "18px 0",
          }}>
            {error}
          </div>
        )}

        {loading ? (
          <p>Loading packing list...</p>
        ) : (
          <>
            {isAdmin && (
              <section style={{
                background: "white",
                border: "1px solid #EAE8DC",
                borderRadius: "15px",
                padding: "20px",
                margin: "22px 0",
              }}>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "15px",
                  flexWrap: "wrap",
                  alignItems: "center",
                }}>
                  <div>
                    <strong>Master Checklist</strong>
                    <p style={{
                      color: "#85877B",
                      fontSize: "13px",
                      margin: "6px 0 0",
                    }}>
                      {items.length} items currently in this trip.
                    </p>
                  </div>

                  <button
                    style={buttonStyle}
                    onClick={copyMasterChecklist}
                    disabled={copying}
                  >
                    {copying ? "Copying..." : "＋ Copy Master Checklist"}
                  </button>
                </div>
              </section>
            )}

            <section style={{
              background: "white",
              border: "1px solid #EAE8DC",
              borderRadius: "15px",
              padding: "20px",
              marginBottom: "20px",
            }}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}>
                <strong>Family Packing Progress</strong>
                <strong style={{ color: "#71845E", fontSize: "22px" }}>
                  {completion}%
                </strong>
              </div>

              <div style={{
                background: "#EAECE3",
                height: "10px",
                borderRadius: "20px",
                overflow: "hidden",
                margin: "13px 0",
              }}>
                <div style={{
                  background: "#71845E",
                  height: "100%",
                  width: `${completion}%`,
                  borderRadius: "20px",
                }} />
              </div>

              <p style={{
                color: "#85877B",
                fontSize: "13px",
                marginBottom: 0,
              }}>
                {packedItems.length} of {assignedItems.length} assigned items packed
              </p>

              {isAdmin && members.map((member) => {
                const memberItems = items.filter(
                  (item) => item.assigned_to === member.id
                );
                const memberPacked = memberItems.filter((item) =>
                  progress.some(
                    (p) =>
                      p.packing_item_id === item.id &&
                      p.user_id === member.id &&
                      p.is_packed
                  )
                );

                return (
                  <div key={member.id} style={{
                    borderTop: "1px solid #F0EFE8",
                    padding: "12px 0 0",
                    marginTop: "12px",
                  }}>
                    <div style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "13px",
                    }}>
                      <strong>
                        {member.nickname || member.full_name || "Member"}
                      </strong>
                      <span style={{ color: "#71845E" }}>
                        {memberPacked.length} / {memberItems.length}
                      </span>
                    </div>
                  </div>
                );
              })}
            </section>

            {items.length === 0 ? (
              <div style={{
                background: "white",
                borderRadius: "15px",
                padding: "45px 20px",
                textAlign: "center",
              }}>
                <div style={{ fontSize: "42px" }}>🧳</div>
                <h2>Your packing list is empty</h2>
                <p style={{ color: "#85877B" }}>
                  {isAdmin
                    ? "Copy your Master Checklist to get started."
                    : "Your admin has not added packing items yet."}
                </p>
              </div>
            ) : (
              CATEGORIES.map((category) => {
                const categoryItems = items.filter(
                  (item) => item.category === category
                );

                if (categoryItems.length === 0) return null;

                return (
                  <section key={category} style={{
                    background: "white",
                    border: "1px solid #EAE8DC",
                    borderRadius: "15px",
                    marginBottom: "13px",
                    overflow: "hidden",
                  }}>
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
                        {categoryItems.map((item) => {
                          const canUpdate =
                            !isAdmin && item.assigned_to === userId;

                          return (
                            <div key={item.id} style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "10px",
                              padding: "12px 0",
                              borderBottom: "1px solid #F0EFE8",
                              flexWrap: "wrap",
                            }}>
                              <div style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                flex: 1,
                                minWidth: "150px",
                              }}>
                                {canUpdate && (
                                  <input
                                    type="checkbox"
                                    checked={isPacked(item)}
                                    onChange={(e) =>
                                      updateProgress(item, e.target.checked)
                                    }
                                    style={{
                                      width: "18px",
                                      height: "18px",
                                      accentColor: "#71845E",
                                    }}
                                  />
                                )}

                                <div>
                                  <div style={{
                                    fontSize: "14px",
                                    fontWeight: 600,
                                    textDecoration:
                                      isPacked(item) ? "line-through" : "none",
                                    color: isPacked(item) ? "#9A9A83" : "#394333",
                                  }}>
                                    {item.item_name}
                                    {item.quantity > 1
                                      ? ` × ${item.quantity}`
                                      : ""}
                                  </div>
                                  <div style={{
                                    color: "#9A9A83",
                                    fontSize: "12px",
                                    marginTop: "4px",
                                  }}>
                                    {isAdmin
                                      ? memberName(item.assigned_to)
                                      : item.assigned_to === userId
                                      ? "Assigned to you"
                                      : ""}
                                  </div>
                                </div>
                              </div>

                              {isAdmin && (
                                <div style={{
                                  display: "flex",
                                  gap: "7px",
                                  alignItems: "center",
                                }}>
                                  <select
                                    style={selectStyle}
                                    value={item.assigned_to ?? ""}
                                    onChange={(e) =>
                                      assignMember(item, e.target.value)
                                    }
                                  >
                                    <option value="">Unassigned</option>
                                    {members.map((member) => (
                                      <option
                                        key={member.id}
                                        value={member.id}
                                      >
                                        {member.nickname ||
                                          member.full_name ||
                                          "Member"}
                                      </option>
                                    ))}
                                  </select>

                                  <button
                                    onClick={() => deleteItem(item)}
                                    style={{
                                      border: "none",
                                      background: "#F8EAE6",
                                      color: "#A34E42",
                                      borderRadius: "8px",
                                      padding: "7px 9px",
                                      cursor: "pointer",
                                    }}
                                  >
                                    Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </>
        )}
      </div>
    </main>
  );
}
