
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Trip = {
  id: string;
  name: string;
  destination: string | null;
};

type Day = {
  id: string;
  day_number: number;
  day_date: string;
  title: string | null;
};

type Activity = {
  id: string;
  day_id: string;
  activity_name: string;
  category: string;
  location: string | null;
  address: string | null;
  google_maps_url: string | null;
};

type MapPlace = Activity & {
  day_number: number;
  day_date: string;
  latitude: number;
  longitude: number;
  display_address: string;
};

declare global {
  interface Window {
    L: any;
  }
}

const DAY_COLORS = [
  "#71845E",
  "#D69A54",
  "#8B91B8",
  "#C77D78",
  "#6F9EAA",
  "#A58AB8",
];

export default function TravelMapPage() {
  const supabase = useMemo(() => createClient(), []);
  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const markersLayer = useRef<any>(null);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTrip, setSelectedTrip] = useState("");
  const [days, setDays] = useState<Day[]>([]);
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [selectedDay, setSelectedDay] = useState("all");
  const [loading, setLoading] = useState(true);
  const [geocoding, setGeocoding] = useState(false);
  const [error, setError] = useState("");
  const [mapReady, setMapReady] = useState(false);

  async function loadTrips() {
    setLoading(true);
    setError("");

    const { data, error: tripError } = await supabase
      .from("trips")
      .select("id, name, destination")
      .order("start_date", { ascending: true });

    if (tripError) {
      setError(tripError.message);
      setLoading(false);
      return;
    }

    const tripList = (data ?? []) as Trip[];
    setTrips(tripList);

    if (tripList.length > 0) {
      const japanTrip = tripList.find((trip) =>
        trip.name.toLowerCase().includes("japan")
      );

      setSelectedTrip((japanTrip ?? tripList[0]).id);
    } else {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTrips();
  }, []);

  useEffect(() => {
    if (!selectedTrip) return;

    async function loadItinerary() {
      setLoading(true);
      setError("");
      setPlaces([]);
      setSelectedDay("all");

      const { data: dayData, error: dayError } = await supabase
        .from("itinerary_days")
        .select("id, day_number, day_date, title")
        .eq("trip_id", selectedTrip)
        .order("day_number");

      if (dayError) {
        setError(dayError.message);
        setLoading(false);
        return;
      }

      const dayList = (dayData ?? []) as Day[];
      setDays(dayList);

      if (dayList.length === 0) {
        setLoading(false);
        return;
      }

      const dayIds = dayList.map((day) => day.id);

      const { data: activityData, error: activityError } = await supabase
        .from("itinerary_items")
        .select(
          "id, day_id, activity_name, category, location, address, google_maps_url"
        )
        .in("day_id", dayIds)
        .order("start_time");

      if (activityError) {
        setError(activityError.message);
        setLoading(false);
        return;
      }

      const activities = (activityData ?? []) as Activity[];

      const trip = trips.find((entry) => entry.id === selectedTrip);
      await geocodeActivities(activities, dayList, trip?.destination ?? "");
      setLoading(false);
    }

    loadItinerary();
  }, [selectedTrip, trips]);

  async function geocodeActivities(
    activities: Activity[],
    dayList: Day[],
    destination: string
  ) {
    setGeocoding(true);

    const results: MapPlace[] = [];
    const dayMap = new Map(dayList.map((day) => [day.id, day]));

    const searchable = activities.filter(
      (activity) => activity.address || activity.location
    );

    for (let index = 0; index < searchable.length; index++) {
      const activity = searchable[index];
      const day = dayMap.get(activity.day_id);

      if (!day) continue;

      const searchText = [
        activity.address || activity.location,
        destination,
        "Japan",
      ]
        .filter(Boolean)
        .join(", ");

      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
            searchText
          )}`
        );

        if (!response.ok) continue;

        const data = await response.json();

        if (data.length > 0) {
          results.push({
            ...activity,
            day_number: day.day_number,
            day_date: day.day_date,
            latitude: Number(data[0].lat),
            longitude: Number(data[0].lon),
            display_address:
              activity.address || activity.location || data[0].display_name,
          });
        }
      } catch {
        // Skip a place if its coordinates cannot be found.
      }

      // Respect Nominatim's public geocoding usage limit.
      if (index < searchable.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1100));
      }
    }

    setPlaces(results);
    setGeocoding(false);
  }

  useEffect(() => {
    let cancelled = false;

    async function setupMap() {
      if (!mapElement.current) return;

      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      if (!window.L) {
        await new Promise<void>((resolve, reject) => {
          const existing = document.getElementById("leaflet-js");

          if (existing) {
            existing.addEventListener("load", () => resolve(), {
              once: true,
            });
            if (window.L) resolve();
            return;
          }

          const script = document.createElement("script");
          script.id = "leaflet-js";
          script.src =
            "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Unable to load map."));
          document.body.appendChild(script);
        });
      }

      if (cancelled || !mapElement.current || !window.L) return;

      if (!mapInstance.current) {
        mapInstance.current = window.L.map(mapElement.current).setView(
          [34.6937, 135.5023],
          11
        );

        window.L.tileLayer(
          "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
          }
        ).addTo(mapInstance.current);

        markersLayer.current = window.L.layerGroup().addTo(
          mapInstance.current
        );
      }

      setMapReady(true);
    }

    setupMap().catch(() => {
      if (!cancelled) {
        setError("Unable to load the map. Please refresh the page.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const visiblePlaces =
    selectedDay === "all"
      ? places
      : places.filter(
          (place) => place.day_number === Number(selectedDay)
        );

  useEffect(() => {
    if (!mapReady || !mapInstance.current || !markersLayer.current) return;

    const L = window.L;
    markersLayer.current.clearLayers();

    const coordinates: [number, number][] = [];

    visiblePlaces.forEach((place) => {
      const color = DAY_COLORS[(place.day_number - 1) % DAY_COLORS.length];

      const marker = L.circleMarker(
        [place.latitude, place.longitude],
        {
          radius: 9,
          color: "#FFFFFF",
          weight: 2,
          fillColor: color,
          fillOpacity: 1,
        }
      );

      const mapsUrl =
        place.google_maps_url ||
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          place.address || place.location || place.activity_name
        )}`;

      marker.bindPopup(`
        <div style="min-width:180px;font-family:Arial,sans-serif;color:#394333">
          <strong>${escapeHtml(place.activity_name)}</strong>
          <p style="margin:7px 0;font-size:12px">
            Day ${place.day_number} · ${escapeHtml(place.day_date)}
          </p>
          <p style="margin:7px 0;font-size:12px">
            ${escapeHtml(place.display_address)}
          </p>
          <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer"
             style="color:#71845E;font-weight:600">
            Open in Google Maps ↗
          </a>
        </div>
      `);

      marker.addTo(markersLayer.current);
      coordinates.push([place.latitude, place.longitude]);
    });

    if (coordinates.length === 1) {
      mapInstance.current.setView(coordinates[0], 14);
    } else if (coordinates.length > 1) {
      mapInstance.current.fitBounds(
        L.latLngBounds(coordinates).pad(0.15)
      );
    }
  }, [visiblePlaces, mapReady]);

  function escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };
      return entities[character];
    });
  }

  const selectedTripName =
    trips.find((trip) => trip.id === selectedTrip)?.name ?? "Travel Map";

  const pageStyle: React.CSSProperties = {
    minHeight: "100vh",
    background: "#F8F6EE",
    padding: "32px 20px",
    color: "#394333",
    fontFamily: "Arial, sans-serif",
  };

  const buttonStyle: React.CSSProperties = {
    border: "1px solid #DDE2D2",
    borderRadius: "9px",
    padding: "9px 13px",
    background: "white",
    color: "#536448",
    fontWeight: 600,
    cursor: "pointer",
  };

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <button
          onClick={() => (window.location.href = "/")}
          style={{ ...buttonStyle, marginBottom: "20px" }}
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

        <h1 style={{ fontSize: "30px", margin: "5px 0" }}>
          Travel Map
        </h1>

        <p style={{ color: "#85877B", marginTop: 0 }}>
          Explore all your planned places on one map.
        </p>

        {error && (
          <div
            style={{
              background: "#FCEBE7",
              color: "#A34E42",
              padding: "12px 16px",
              borderRadius: "10px",
              margin: "16px 0",
            }}
          >
            {error}
          </div>
        )}

        {loading && (
          <p style={{ color: "#85877B" }}>Loading your travel itinerary...</p>
        )}

        {!loading && trips.length === 0 && (
          <section
            style={{
              background: "white",
              padding: "30px",
              borderRadius: "15px",
            }}
          >
            No trips found. Create a trip first.
          </section>
        )}

        {trips.length > 0 && (
          <>
            <section
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "12px",
                background: "white",
                padding: "16px",
                borderRadius: "14px",
                margin: "20px 0",
                border: "1px solid #EAE8DC",
              }}
            >
              <label style={{ fontSize: "13px", fontWeight: 600 }}>
                Select Trip
              </label>

              <select
                value={selectedTrip}
                onChange={(event) => setSelectedTrip(event.target.value)}
                style={{
                  ...buttonStyle,
                  minWidth: "200px",
                }}
              >
                {trips.map((trip) => (
                  <option key={trip.id} value={trip.id}>
                    {trip.name}
                  </option>
                ))}
              </select>

              <span style={{ color: "#85877B", fontSize: "13px" }}>
                {selectedTripName}
              </span>
            </section>

            <section
              style={{
                background: "white",
                border: "1px solid #EAE8DC",
                borderRadius: "15px",
                padding: "16px",
                marginBottom: "18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  alignItems: "center",
                }}
              >
                <button
                  onClick={() => setSelectedDay("all")}
                  style={{
                    ...buttonStyle,
                    background:
                      selectedDay === "all" ? "#71845E" : "white",
                    color: selectedDay === "all" ? "white" : "#536448",
                  }}
                >
                  All Days
                </button>

                {days.map((day) => {
                  const active = selectedDay === String(day.day_number);
                  const color =
                    DAY_COLORS[(day.day_number - 1) % DAY_COLORS.length];

                  return (
                    <button
                      key={day.id}
                      onClick={() =>
                        setSelectedDay(String(day.day_number))
                      }
                      style={{
                        ...buttonStyle,
                        background: active ? color : "white",
                        color: active ? "white" : "#536448",
                      }}
                    >
                      Day {day.day_number}
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "14px",
                  marginTop: "15px",
                }}
              >
                {days.map((day) => (
                  <span
                    key={day.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      color: "#77796E",
                      fontSize: "12px",
                    }}
                  >
                    <span
                      style={{
                        width: "10px",
                        height: "10px",
                        borderRadius: "50%",
                        background:
                          DAY_COLORS[(day.day_number - 1) % DAY_COLORS.length],
                      }}
                    />
                    Day {day.day_number}
                  </span>
                ))}
              </div>
            </section>

            <section
              style={{
                background: "white",
                border: "1px solid #EAE8DC",
                borderRadius: "15px",
                padding: "12px",
                overflow: "hidden",
              }}
            >
              <div
                ref={mapElement}
                style={{
                  width: "100%",
                  height: "560px",
                  borderRadius: "10px",
                  background: "#E8E9DF",
                  zIndex: 1,
                }}
              />
            </section>

            <section
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "10px",
                margin: "15px 2px",
                color: "#85877B",
                fontSize: "13px",
              }}
            >
              <span>
                {visiblePlaces.length} mapped places
                {selectedDay !== "all" ? ` · Day ${selectedDay}` : ""}
              </span>
              {geocoding && <span>Finding place coordinates...</span>}
            </section>

            {!geocoding && places.length === 0 && !loading && (
              <div
                style={{
                  background: "white",
                  padding: "22px",
                  borderRadius: "12px",
                  color: "#85877B",
                  fontSize: "14px",
                  marginTop: "15px",
                }}
              >
                No mappable places found yet. Add an Address or Location to
                your itinerary activities, then refresh this page.
              </div>
            )}

            {visiblePlaces.length > 0 && (
              <section style={{ marginTop: "24px" }}>
                <h2 style={{ fontSize: "19px" }}>Places in this view</h2>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(230px, 1fr))",
                    gap: "12px",
                  }}
                >
                  {visiblePlaces.map((place) => (
                    <article
                      key={place.id}
                      style={{
                        background: "white",
                        border: "1px solid #EAE8DC",
                        borderRadius: "12px",
                        padding: "15px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          marginBottom: "8px",
                        }}
                      >
                        <span
                          style={{
                            width: "10px",
                            height: "10px",
                            borderRadius: "50%",
                            background:
                              DAY_COLORS[
                                (place.day_number - 1) % DAY_COLORS.length
                              ],
                          }}
                        />
                        <span
                          style={{
                            fontSize: "12px",
                            color: "#85877B",
                          }}
                        >
                          Day {place.day_number} · {place.day_date}
                        </span>
                      </div>

                      <strong>{place.activity_name}</strong>

                      <p
                        style={{
                          color: "#85877B",
                          fontSize: "12px",
                          lineHeight: 1.5,
                        }}
                      >
                        {place.display_address}
                      </p>

                      <a
                        href={
                          place.google_maps_url ||
                          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            place.address ||
                              place.location ||
                              place.activity_name
                          )}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: "#71845E",
                          fontSize: "13px",
                          fontWeight: 600,
                          textDecoration: "none",
                        }}
                      >
                        Open in Google Maps ↗
                      </a>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
