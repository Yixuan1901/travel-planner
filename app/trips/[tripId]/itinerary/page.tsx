
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../utils/supabase/client";

type Trip = {
  name: string;
  destination: string | null;
};

type ItineraryDay = {
  id: string;
  day_number: number;
  day_date: string;
  title: string | null;
  location: string | null;
  notes: string | null;
};

export default function ItineraryPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;

  const supabase = useMemo(() => createClient(), []);

  const [trip, setTrip] = useState<Trip | null>(null);
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadItinerary() {
      setLoading(true);
      setError("");

      const { data: tripData, error: tripError } = await supabase
        .from("trips")
        .select("name, destination")
        .eq("id", tripId)
        .single();

      if (tripError) {
        setError(tripError.message);
        setLoading(false);
        return;
      }

      setTrip(tripData);

      const { data: dayData, error: dayError } = await supabase
        .from("itinerary_days")
        .select("id, day_number, day_date, title, location, notes")
        .eq("trip_id", tripId)
        .order("day_number", { ascending: true });

      if (dayError) {
        setError(dayError.message);
      } else {
        setDays(dayData ?? []);
      }

      setLoading(false);
    }

    if (tripId) {
      loadItinerary();
    }
  }, [tripId, supabase]);

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-GB",
      {
        weekday: "long",
        day: "numeric",
        month: "long",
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

  const cardStyle: React.CSSProperties = {
    background: "#FFFFFF",
    border: "1px solid #EAE8DC",
    borderRadius: "16px",
    padding: "20px",
    marginBottom: "15px",
  };

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: "850px", margin: "0 auto" }}>

        <button
          onClick={() => {
            window.location.href = "/trips";
          }}
          style={{
            border: "1px solid #DDE2D2",
            borderRadius: "10px",
            padding: "9px 14px",
            background: "#FFFFFF",
            color: "#536448",
            fontWeight: 600,
            cursor: "pointer",
            marginBottom: "25px",
          }}
        >
          ← Back to My Trips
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
          Daily Itinerary
        </h1>

        {trip && (
          <>
            <h2 style={{ fontSize: "21px", marginBottom: "5px" }}>
              {trip.name}
            </h2>

            <p style={{ color: "#85877B", marginTop: 0 }}>
              📍 {trip.destination || "Destination not set"}
            </p>
          </>
        )}

        <div
          style={{
            borderTop: "1px solid #E5E3D8",
            margin: "25px 0",
          }}
        />

        {loading ? (
          <p>Loading your itinerary...</p>
        ) : error ? (
          <div
            style={{
              background: "#FCEBE7",
              color: "#A34E42",
              padding: "14px",
              borderRadius: "10px",
            }}
          >
            {error}
          </div>
        ) : days.length === 0 ? (
          <div style={cardStyle}>
            No itinerary days have been added yet.
          </div>
        ) : (
          <>
            <p style={{ color: "#85877B", marginBottom: "20px" }}>
              {days.length} days planned for this trip
            </p>

            {days.map((day) => (
              <section key={day.id} style={cardStyle}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      background: "#E9EDDF",
                      color: "#71845E",
                      borderRadius: "20px",
                      padding: "6px 12px",
                      fontSize: "12px",
                      fontWeight: 700,
                    }}
                  >
                    DAY {day.day_number}
                  </span>

                  <span style={{ color: "#85877B", fontSize: "13px" }}>
                    {formatDate(day.day_date)}
                  </span>
                </div>

                <h2 style={{ fontSize: "21px", marginBottom: "6px" }}>
                  {day.title || `Day ${day.day_number}`}
                </h2>

                {day.location && (
                  <p style={{ color: "#71845E", fontSize: "14px" }}>
                    📍 {day.location}
                  </p>
                )}

                <div
                  style={{
                    borderLeft: "2px solid #DDE4D2",
                    padding: "12px 0 12px 17px",
                    marginTop: "18px",
                  }}
                >
                  <p style={{ color: "#9A9A83", fontSize: "13px" }}>
                    No activities added yet.
                  </p>
                  <p
                    style={{
                      color: "#85877B",
                      fontSize: "12px",
                      marginBottom: 0,
                    }}
                  >
                    Your activities will appear here.
                  </p>
                </div>

                {day.notes && (
                  <p style={{ fontSize: "13px", color: "#85877B" }}>
                    📝 {day.notes}
                  </p>
                )}
              </section>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
