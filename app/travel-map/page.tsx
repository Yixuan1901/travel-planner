
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Trip = {
  id: string;
  name: string;
  destination: string | null;
  start_date: string;
  end_date: string;
};

type ItineraryDay = {
  id: string;
  day_number: number;
  day_date: string;
  title: string | null;
};

type ItineraryItem = {
  id: string;
  day_id: string;
  activity_name: string;
  category: string;
  location: string | null;
  address: string | null;
  google_maps_url: string | null;
  start_time: string | null;
  is_flight: boolean;
};

export default function TravelMapPage() {
  const supabase = useMemo(() => createClient(), []);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [items, setItems] = useState<ItineraryItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<ItineraryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTrips() {
      setLoading(true);
      setError("");

      const { data, error: tripError } = await supabase
        .from("trips")
        .select("id, name, destination, start_date, end_date")
        .order("start_date", { ascending: true });

      if (tripError) {
        setError(tripError.message);
        setLoading(false);
        return;
      }

      const loadedTrips = data ?? [];
      setTrips(loadedTrips);

      if (loadedTrips.length > 0) {
        const japanTrip =
          loadedTrips.find((trip) => trip.name === "Japan 2027") ??
          loadedTrips[0];

        setSelectedTripId(japanTrip.id);
      } else {
        setLoading(false);
      }
    }

    loadTrips();
  }, [supabase]);

  useEffect(() => {
    if (!selectedTripId) return;

    async function loadMapData() {
      setLoading(true);
      setError("");
      setSelectedItem(null);

      const { data: dayData, error: dayError } = await supabase
        .from("itinerary_days")
        .select("id, day_number, day_date, title")
        .eq("trip_id", selectedTripId)
        .order("day_number", { ascending: true });

      if (dayError) {
        setError(dayError.message);
        setDays([]);
        setItems([]);
        setLoading(false);
        return;
      }

      const loadedDays = dayData ?? [];
      setDays(loadedDays);

      if (loadedDays.length === 0) {
        setItems([]);
        setLoading(false);
        return;
      }

      const { data: itemData, error: itemError } = await supabase
        .from("itinerary_items")
        .select(
          "id, day_id, activity_name, category, location, address, google_maps_url, start_time, is_flight"
        )
        .in(
          "day_id",
          loadedDays.map((day) => day.id)
        )
        .order("sort_order", { ascending: true });

      if (itemError) {
        setError(itemError.message);
        setItems([]);
      } else {
        const loadedItems = itemData ?? [];
        setItems(loadedItems);

        const firstPlace = loadedItems.find(
          (item) => item.address || item.location || item.google_maps_url
        );

        setSelectedItem(firstPlace ?? null);
      }

      setLoading(false);
    }

    loadMapData();
  }, [selectedTripId, supabase]);

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function formatTime(time: string | null) {
    return time ? time.slice(0, 5) : "";
  }

  function getMapQuery(item: ItineraryItem) {
    return [
      item.address,
      item.location,
      item.activity_name,
    ]
      .filter(Boolean)
      .join(", ");
  }

  const selectedTrip = trips.find(
    (trip) => trip.id === selectedTripId
  );

  const mapQuery = selectedItem ? getMapQuery(selectedItem) : "";

  const mapEmbedUrl = mapQuery
    ? `https://maps.google.com/maps?q=${encodeURIComponent(
        mapQuery
      )}&output=embed`
    : "";

  const mapOpenUrl = selectedItem
    ? selectedItem.google_maps_url ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        mapQuery
      )}`
    : "";

  const pageStyle: React.CSSProperties = {
    minHeight: "100vh",
    background: "#F8F6EE",
    padding: "36px 20px",
    color: "#394333",
    fontFamily: "Arial, sans-serif",
  };

  const buttonStyle: React.CSSProperties = {
    border: "1px solid #DDE2D2",
    borderRadius: "9px",
    padding: "9px 13px",
    background: "#FFFFFF",
    color: "#536448",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: "13px",
  };

  const cardStyle: React.CSSProperties = {
    background: "#FFFFFF",
    border: "1px solid #EAE8DC",
    borderRadius: "14px",
    padding: "17px",
    marginBottom: "12px",
  };

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
        <button
          onClick={() => {
            window.location.href = "/";
          }}
          style={{ ...buttonStyle, marginBottom: "25px" }}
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

        <h1 style={{ fontSize: "32px", marginBottom: "8px" }}>
          Travel Map
        </h1>

        <p style={{ color: "#85877B", marginTop: 0 }}>
          Explore all the places in your family itinerary.
        </p>

        <div
          style={{
            borderTop: "1px solid #E5E3D8",
            margin: "25px 0",
          }}
        />

        {error && (
          <div
            style={{
              background: "#FCEBE7",
              color: "#A34E42",
              padding: "14px",
              borderRadius: "10px",
              marginBottom: "18px",
            }}
          >
            {error}
          </div>
        )}

        <div style={{ ...cardStyle, marginBottom: "20px" }}>
          <label
            style={{
              display: "block",
              fontSize: "13px",
              fontWeight: 700,
              color: "#71845E",
              marginBottom: "8px",
            }}
          >
            SELECT TRIP
          </label>

          <select
            value={selectedTripId}
            onChange={(e) => setSelectedTripId(e.target.value)}
            style={{
              width: "100%",
              maxWidth: "400px",
              padding: "11px 12px",
              border: "1px solid #DDE2D2",
              borderRadius: "9px",
              background: "#FFFFFF",
              color: "#394333",
              fontSize: "14px",
            }}
          >
            {trips.map((trip) => (
              <option key={trip.id} value={trip.id}>
                {trip.name}
              </option>
            ))}
          </select>

          {selectedTrip && (
            <p
              style={{
                fontSize: "13px",
                color: "#85877B",
                marginBottom: 0,
              }}
            >
              📍 {selectedTrip.destination || "Destination not set"}
            </p>
          )}
        </div>

        {loading ? (
          <p>Loading your travel map...</p>
        ) : trips.length === 0 ? (
          <div style={cardStyle}>No trips available yet.</div>
        ) : (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "20px",
                alignItems: "start",
              }}
            >
              <section>
                <h2 style={{ fontSize: "19px", marginTop: 0 }}>
                  📍 Places in Your Itinerary
                </h2>

                {days.map((day) => {
                  const dayItems = items.filter(
                    (item) =>
                      item.day_id === day.id &&
                      (item.address ||
                        item.location ||
                        item.google_maps_url)
                  );

                  return (
                    <div key={day.id} style={cardStyle}>
                      <div style={{ marginBottom: "12px" }}>
                        <strong style={{ color: "#71845E" }}>
                          DAY {day.day_number}
                        </strong>

                        <div
                          style={{
                            fontSize: "12px",
                            color: "#85877B",
                            marginTop: "4px",
                          }}
                        >
                          {formatDate(day.day_date)}
                        </div>

                        {day.title && (
                          <div style={{ fontWeight: 700, marginTop: "5px" }}>
                            {day.title}
                          </div>
                        )}
                      </div>

                      {dayItems.length === 0 ? (
                        <p
                          style={{
                            fontSize: "13px",
                            color: "#9A9A83",
                          }}
                        >
                          No locations added yet.
                        </p>
                      ) : (
                        <div style={{ display: "grid", gap: "8px" }}>
                          {dayItems.map((item) => {
                            const active = selectedItem?.id === item.id;

                            return (
                              <button
                                key={item.id}
                                onClick={() => setSelectedItem(item)}
                                style={{
                                  textAlign: "left",
                                  padding: "12px",
                                  borderRadius: "10px",
                                  border: active
                                    ? "1px solid #91A27D"
                                    : "1px solid #EAE8DC",
                                  background: active
                                    ? "#F1F3E9"
                                    : "#FFFFFF",
                                  color: "#394333",
                                  cursor: "pointer",
                                }}
                              >
                                <div
                                  style={{
                                    fontSize: "12px",
                                    color: "#85877B",
                                    marginBottom: "5px",
                                  }}
                                >
                                  {item.is_flight
                                    ? "✈ Flight"
                                    : item.category}
                                  {item.start_time
                                    ? ` · ${formatTime(item.start_time)}`
                                    : ""}
                                </div>

                                <strong style={{ fontSize: "14px" }}>
                                  {item.activity_name}
                                </strong>

                                {(item.location || item.address) && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#71845E",
                                      marginTop: "5px",
                                    }}
                                  >
                                    📍 {item.location || item.address}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>

              <section style={{ position: "sticky", top: "20px" }}>
                <h2 style={{ fontSize: "19px", marginTop: 0 }}>
                  🗺️ Location Preview
                </h2>

                <div
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #EAE8DC",
                    borderRadius: "14px",
                    overflow: "hidden",
                  }}
                >
                  {selectedItem ? (
                    <>
                      <div style={{ padding: "16px" }}>
                        <strong style={{ fontSize: "16px" }}>
                          {selectedItem.activity_name}
                        </strong>

                        {selectedItem.location && (
                          <p
                            style={{
                              fontSize: "13px",
                              color: "#71845E",
                              marginBottom: "5px",
                            }}
                          >
                            📍 {selectedItem.location}
                          </p>
                        )}

                        {selectedItem.address && (
                          <p
                            style={{
                              fontSize: "12px",
                              color: "#85877B",
                              marginTop: "5px",
                            }}
                          >
                            {selectedItem.address}
                          </p>
                        )}
                      </div>

                      <iframe
                        key={selectedItem.id}
                        src={mapEmbedUrl}
                        title={`Map for ${selectedItem.activity_name}`}
                        width="100%"
                        height="380"
                        style={{ border: 0, display: "block" }}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />

                      <div style={{ padding: "15px" }}>
                        <a
                          href={mapOpenUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "block",
                            textAlign: "center",
                            padding: "12px",
                            background: "#71845E",
                            color: "#FFFFFF",
                            borderRadius: "9px",
                            textDecoration: "none",
                            fontWeight: 700,
                            fontSize: "13px",
                          }}
                        >
                          Open in Google Maps ↗
                        </a>
                      </div>
                    </>
                  ) : (
                    <div
                      style={{
                        padding: "35px 20px",
                        textAlign: "center",
                        color: "#85877B",
                      }}
                    >
                      <div style={{ fontSize: "35px", marginBottom: "12px" }}>
                        🗺️
                      </div>
                      Select a place from your itinerary to preview its
                      location.
                    </div>
                  )}
                </div>

                <p
                  style={{
                    fontSize: "11px",
                    color: "#9A9A83",
                    lineHeight: 1.6,
                  }}
                >
                  Map provided by Google Maps. Select a different itinerary
                  place to view its location.
                </p>
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
