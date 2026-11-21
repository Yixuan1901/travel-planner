
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../utils/supabase/client";

type Trip = {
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
  location: string | null;
  notes: string | null;
};

type ItineraryItem = {
  id: string;
  day_id: string;
  activity_name: string;
  category: string;
  start_time: string | null;
  duration_minutes: number | null;
  start_timezone: string;
  is_flight: boolean;
  arrival_date: string | null;
  arrival_time: string | null;
  arrival_timezone: string | null;
  location: string | null;
  address: string | null;
  google_maps_url: string | null;
  budget_amount: number | null;
  currency: string;
  notes: string | null;
  status: string;
  sort_order: number;
};

type ActivityForm = {
  activity_name: string;
  category: string;
  start_time: string;
  duration_minutes: string;
  start_timezone: string;
  is_flight: boolean;
  arrival_date: string;
  arrival_time: string;
  arrival_timezone: string;
  location: string;
  address: string;
  google_maps_url: string;
  budget_amount: string;
  currency: string;
  notes: string;
};

type WeatherData = {
  unavailable?: boolean;
  error?: boolean;
  city?: string;
  code?: number;
  max?: number | null;
  min?: number | null;
  rain?: number | null;
};

const currencies = [
  { value: "MYR", label: "MYR – Malaysian Ringgit" },
  { value: "JPY", label: "JPY – Japanese Yen" },
];

const validCurrency = (currency: string | null | undefined) =>
  currency === "MYR" || currency === "JPY" ? currency : "JPY";

const emptyForm: ActivityForm = {
  activity_name: "",
  category: "activity",
  start_time: "",
  duration_minutes: "",
  start_timezone: "Asia/Tokyo",
  is_flight: false,
  arrival_date: "",
  arrival_time: "",
  arrival_timezone: "Asia/Tokyo",
  location: "",
  address: "",
  google_maps_url: "",
  budget_amount: "",
  currency: "JPY",
  notes: "",
};

const timezones = [
  { value: "Asia/Kuala_Lumpur", label: "Malaysia (MYT, UTC+8)" },
  { value: "Asia/Singapore", label: "Singapore (SGT, UTC+8)" },
  { value: "Asia/Shanghai", label: "China / Shanghai (CST, UTC+8)" },
  { value: "Asia/Tokyo", label: "Japan (JST, UTC+9)" },
  { value: "Asia/Seoul", label: "South Korea (KST, UTC+9)" },
  { value: "Asia/Bangkok", label: "Thailand (ICT, UTC+7)" },
  { value: "Asia/Taipei", label: "Taiwan (UTC+8)" },
  { value: "Asia/Hong_Kong", label: "Hong Kong (UTC+8)" },
  { value: "Europe/London", label: "London" },
  { value: "Europe/Paris", label: "Paris" },
  { value: "America/New_York", label: "New York" },
  { value: "America/Los_Angeles", label: "Los Angeles" },
  { value: "Australia/Sydney", label: "Sydney" },
];

const categories = [
  { value: "food", label: "🍜 Food" },
  { value: "shopping", label: "🛍️ Shopping" },
  { value: "sightseeing", label: "📸 Sightseeing" },
  { value: "transport", label: "🚆 Transport" },
  { value: "hotel", label: "🏨 Hotel" },
  { value: "activity", label: "🎡 Activity" },
  { value: "other", label: "📌 Other" },
];

// -----------------------------------------------------
// AUTOMATIC ITINERARY DAY CREATION
// Creates missing days based on trip start_date/end_date.
// Existing days and activities are never deleted.
// -----------------------------------------------------

function getDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getDayNumber(startDate: string, currentDate: string) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const current = new Date(`${currentDate}T00:00:00Z`);

  return Math.floor(
    (current.getTime() - start.getTime()) / 86400000
  ) + 1;
}

function getMissingItineraryDates(
  startDate: string,
  endDate: string,
  existingDays: ItineraryDay[]
) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end < start
  ) {
    return [];
  }

  const existingDates = new Set(
    existingDays.map((day) => day.day_date)
  );

  const missing: {
    day_number: number;
    day_date: string;
  }[] = [];

  const current = new Date(start);

  while (current <= end && missing.length < 366) {
    const dateString = getDateString(current);

    if (!existingDates.has(dateString)) {
      missing.push({
        day_number: getDayNumber(startDate, dateString),
        day_date: dateString,
      });
    }

    current.setUTCDate(current.getUTCDate() + 1);
  }

  return missing;
}

// -----------------------------------------------------
// DAILY WEATHER
// Uses free Open-Meteo API. No API key required.
// -----------------------------------------------------

function getWeatherDescription(code: number): {
  icon: string;
  description: string;
} {
  if (code === 0) return { icon: "☀️", description: "Clear sky" };
  if (code === 1) return { icon: "🌤️", description: "Mainly clear" };
  if (code === 2) return { icon: "⛅", description: "Partly cloudy" };
  if (code === 3) return { icon: "☁️", description: "Overcast" };

  if ([45, 48].includes(code)) {
    return { icon: "🌫️", description: "Fog" };
  }

  if ([51, 53, 55, 56, 57].includes(code)) {
    return { icon: "🌦️", description: "Drizzle" };
  }

  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { icon: "🌧️", description: "Rain" };
  }

  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { icon: "❄️", description: "Snow" };
  }

  if ([95, 96, 99].includes(code)) {
    return { icon: "⛈️", description: "Thunderstorm" };
  }

  return { icon: "🌤️", description: "Weather forecast" };
}

function getCityName(location: string) {
  return location
    .split(/[→,;]/)[0]
    .trim()
    .replace(/\s+(Japan|日本)$/i, "")
    .trim();
}

function WeatherCard({
  location,
  date,
}: {
  location: string;
  date: string;
}) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadWeather() {
      setLoadingWeather(true);
      setWeather(null);

      if (!location.trim() || !date) {
        setWeather({ unavailable: true });
        setLoadingWeather(false);
        return;
      }

      try {
        const city = getCityName(location);

        const geoParams = new URLSearchParams({
          name: city,
          count: "1",
          language: "en",
          format: "json",
        });

        const geoResponse = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?${geoParams}`
        );

        if (!geoResponse.ok) {
          throw new Error("Unable to find location");
        }

        const geoData = await geoResponse.json();
        const place = geoData.results?.[0];

        if (!place) {
          throw new Error("Location not found");
        }

        const japanDate = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Tokyo",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());

        const targetTime = new Date(`${date}T00:00:00Z`).getTime();
        const todayTime = new Date(`${japanDate}T00:00:00Z`).getTime();

        const daysAhead = Math.round(
          (targetTime - todayTime) / 86400000
        );

        if (daysAhead < 0 || daysAhead > 15) {
          if (!cancelled) {
            setWeather({ unavailable: true });
          }
          return;
        }

        const weatherParams = new URLSearchParams({
          latitude: String(place.latitude),
          longitude: String(place.longitude),
          daily:
            "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
          timezone: "Asia/Tokyo",
          start_date: date,
          end_date: date,
        });

        const weatherResponse = await fetch(
          `https://api.open-meteo.com/v1/forecast?${weatherParams}`
        );

        if (!weatherResponse.ok) {
          throw new Error("Weather forecast unavailable");
        }

        const data = await weatherResponse.json();

        if (!cancelled && data.daily?.time?.length) {
          setWeather({
            city: place.name,
            code: data.daily.weather_code?.[0],
            max: data.daily.temperature_2m_max?.[0] ?? null,
            min: data.daily.temperature_2m_min?.[0] ?? null,
            rain:
              data.daily.precipitation_probability_max?.[0] ?? null,
          });
        } else if (!cancelled) {
          setWeather({ unavailable: true });
        }
      } catch {
        if (!cancelled) {
          setWeather({ error: true });
        }
      } finally {
        if (!cancelled) {
          setLoadingWeather(false);
        }
      }
    }

    loadWeather();

    return () => {
      cancelled = true;
    };
  }, [location, date]);

  return (
    <div
      style={{
        marginTop: "14px",
        padding: "14px 16px",
        background: "#F5F7F0",
        border: "1px solid #E5EBDD",
        borderRadius: "11px",
      }}
    >
      <div
        style={{
          fontSize: "11px",
          fontWeight: 700,
          color: "#71845E",
          letterSpacing: "1px",
          marginBottom: "9px",
        }}
      >
        🌤️ DAILY WEATHER
      </div>

      {loadingWeather ? (
        <p style={{ margin: 0, fontSize: "12px", color: "#85877B" }}>
          Checking weather forecast...
        </p>
      ) : weather?.unavailable ? (
        <p
          style={{
            margin: 0,
            fontSize: "12px",
            color: "#85877B",
            lineHeight: 1.6,
          }}
        >
          Weather forecast will be available closer to your travel date.
        </p>
      ) : weather?.error ? (
        <p style={{ margin: 0, fontSize: "12px", color: "#85877B" }}>
          Unable to load weather. Please try again later.
        </p>
      ) : weather && weather.code !== undefined ? (
        <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "13px",
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontSize: "32px" }}>
              {getWeatherDescription(weather.code).icon}
            </span>

            <div style={{ flex: 1, minWidth: "130px" }}>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 700,
                  color: "#394333",
                  marginBottom: "5px",
                }}
              >
                {weather.city} ·{" "}
                {getWeatherDescription(weather.code).description}
              </div>

              <div
                style={{
                  fontSize: "13px",
                  color: "#71845E",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "5px 14px",
                }}
              >
                <span>↑ {weather.max ?? "—"}°C</span>
                <span>↓ {weather.min ?? "—"}°C</span>
                <span>☔ {weather.rain ?? "—"}% rain</span>
              </div>
            </div>
          </div>

          <p
            style={{
              fontSize: "10px",
              color: "#A0A08E",
              margin: "10px 0 0",
            }}
          >
            Weather forecast by Open-Meteo
          </p>
        </>
      ) : (
        <p style={{ margin: 0, fontSize: "12px", color: "#85877B" }}>
          Weather information is not available.
        </p>
      )}
    </div>
  );
}

export default function ItineraryPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const supabase = useMemo(() => createClient(), []);

  const [trip, setTrip] = useState<Trip | null>(null);
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [items, setItems] = useState<ItineraryItem[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [formDayId, setFormDayId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [form, setForm] = useState<ActivityForm>(emptyForm);
  const [collapsedDays, setCollapsedDays] = useState<string[]>([]);

  // Drag-and-drop state
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    itemId: string;
    position: "before" | "after";
  } | null>(null);
  const [reordering, setReordering] = useState(false);

  const loadItinerary = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      setError("Please log in to view this itinerary.");
      setLoading(false);
      return;
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.user.id)
      .single();

    if (profileError) {
      setError(profileError.message);
      setLoading(false);
      return;
    }

    const admin = profileData.role === "admin";
    setIsAdmin(admin);

    const { data: tripData, error: tripError } = await supabase
      .from("trips")
      .select("name, destination, start_date, end_date")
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
      setLoading(false);
      return;
    }

    let loadedDays = dayData ?? [];

    // Admin automatically creates any missing days.
    if (
      admin &&
      tripData.start_date &&
      tripData.end_date
    ) {
      const missingDays = getMissingItineraryDates(
        tripData.start_date,
        tripData.end_date,
        loadedDays
      );

      if (missingDays.length > 0) {
        const rowsToInsert = missingDays.map((day) => ({
          trip_id: tripId,
          day_number: day.day_number,
          day_date: day.day_date,
          title: null,
          location: null,
          notes: null,
        }));

        const { error: insertError } = await supabase
          .from("itinerary_days")
          .insert(rowsToInsert);

        if (insertError) {
          setError(
            `Unable to create itinerary days: ${insertError.message}`
          );
          setLoading(false);
          return;
        }

        const { data: refreshedDays, error: refreshError } =
          await supabase
            .from("itinerary_days")
            .select("id, day_number, day_date, title, location, notes")
            .eq("trip_id", tripId)
            .order("day_number", { ascending: true });

        if (refreshError) {
          setError(refreshError.message);
          setLoading(false);
          return;
        }

        loadedDays = refreshedDays ?? [];
      }
    }

    setDays(loadedDays);

    if (loadedDays.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    const { data: itemData, error: itemError } = await supabase
      .from("itinerary_items")
      .select("*")
      .in(
        "day_id",
        loadedDays.map((day) => day.id)
      )
      .order("sort_order", { ascending: true });

    if (itemError) {
      setError(itemError.message);
    } else {
      setItems(itemData ?? []);
    }

    setLoading(false);
  }, [tripId, supabase]);

  useEffect(() => {
    if (tripId) {
      setTrip(null);
      setDays([]);
      setItems([]);
      setFormDayId(null);
      setEditingItemId(null);
      setForm(emptyForm);
      setCollapsedDays([]);
      setLoading(true);
      loadItinerary();
    }
  }, [tripId, loadItinerary]);

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function formatTime(time: string | null) {
    return time ? time.slice(0, 5) : "";
  }

  function getTimezoneLabel(value: string | null) {
    return timezones.find((zone) => zone.value === value)?.label ?? value ?? "";
  }

  function getEndTime(
    startTime: string | null,
    durationMinutes: number | null
  ) {
    if (!startTime || !durationMinutes || durationMinutes <= 0) {
      return null;
    }

    const [hours, minutes] = startTime.slice(0, 5).split(":").map(Number);
    const totalMinutes = hours * 60 + minutes + durationMinutes;
    const nextDay = totalMinutes >= 1440;
    const endMinutes = totalMinutes % 1440;

    return {
      time:
        `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:` +
        `${String(endMinutes % 60).padStart(2, "0")}`,
      nextDay,
    };
  }

  function sortActivities(dayItems: ItineraryItem[]) {
    const ordered = [...dayItems].sort(
      (a, b) => a.sort_order - b.sort_order
    );

    const timedItems = ordered
      .filter((item) => item.start_time)
      .sort((a, b) => {
        const timeCompare = a.start_time!.localeCompare(b.start_time!);
        return timeCompare || a.sort_order - b.sort_order;
      });

    let timedIndex = 0;

    return ordered.map((item) => {
      if (!item.start_time) return item;
      return timedItems[timedIndex++];
    });
  }

  function getDailyBudget(dayItems: ItineraryItem[]) {
    const totals: Record<string, number> = {};

    dayItems.forEach((item) => {
      if (item.budget_amount === null || item.budget_amount === undefined) {
        return;
      }

      const currency = (item.currency || "JPY").trim().toUpperCase();
      const amount = Number(item.budget_amount);

      if (!Number.isFinite(amount)) return;

      totals[currency] = (totals[currency] || 0) + amount;
    });

    return Object.entries(totals).sort(([a], [b]) => a.localeCompare(b));
  }

  function toggleDay(dayId: string) {
    if (formDayId === dayId) return;

    setCollapsedDays((current) =>
      current.includes(dayId)
        ? current.filter((id) => id !== dayId)
        : [...current, dayId]
    );
  }

  function expandAllDays() {
    setCollapsedDays([]);
  }

  function collapseAllDays() {
    setCollapsedDays(
      days.filter((day) => day.id !== formDayId).map((day) => day.id)
    );
  }

  function openAddForm(dayId: string) {
    const selectedDay = days.find((day) => day.id === dayId);

    setCollapsedDays((current) => current.filter((id) => id !== dayId));
    setEditingItemId(null);
    setForm({
      ...emptyForm,
      arrival_date: selectedDay?.day_date ?? "",
    });
    setFormDayId(dayId);
  }

  function openEditForm(item: ItineraryItem) {
    setCollapsedDays((current) =>
      current.filter((id) => id !== item.day_id)
    );

    setEditingItemId(item.id);
    setFormDayId(item.day_id);

    setForm({
      activity_name: item.activity_name,
      category: item.category,
      start_time: formatTime(item.start_time),
      duration_minutes: item.duration_minutes?.toString() ?? "",
      start_timezone: item.start_timezone || "Asia/Tokyo",
      is_flight: item.is_flight ?? false,
      arrival_date: item.arrival_date ?? "",
      arrival_time: formatTime(item.arrival_time),
      arrival_timezone: item.arrival_timezone || "Asia/Tokyo",
      location: item.location ?? "",
      address: item.address ?? "",
      google_maps_url: item.google_maps_url ?? "",
      budget_amount: item.budget_amount?.toString() ?? "",
      currency: validCurrency(item.currency),
      notes: item.notes ?? "",
    });
  }

  function closeForm() {
    setFormDayId(null);
    setEditingItemId(null);
    setForm(emptyForm);
  }

  async function saveReorderedDay(
    dayId: string,
    proposedItems: ItineraryItem[]
  ) {
    if (!isAdmin || reordering) return;

    const timedItems = proposedItems
      .filter((item) => item.start_time)
      .sort((a, b) => {
        const timeCompare = a.start_time!.localeCompare(b.start_time!);
        return timeCompare || a.sort_order - b.sort_order;
      });

    let timedIndex = 0;

    const finalOrder = proposedItems.map((item) => {
      if (!item.start_time) return item;
      return timedItems[timedIndex++];
    });

    const previousItems = items;

    const updatedItems = finalOrder.map((item, index) => ({
      ...item,
      sort_order: index + 1,
    }));

    setItems((current) => [
      ...current.filter((item) => item.day_id !== dayId),
      ...updatedItems,
    ]);

    setReordering(true);
    setError("");

    const results = await Promise.all(
      updatedItems.map((item) =>
        supabase
          .from("itinerary_items")
          .update({ sort_order: item.sort_order })
          .eq("id", item.id)
      )
    );

    const failedResult = results.find((result) => result.error);

    if (failedResult?.error) {
      setItems(previousItems);
      setError(
        `Unable to save the new activity order: ${failedResult.error.message}`
      );
    }

    setReordering(false);
    setDraggingItemId(null);
    setDropTarget(null);
  }

  function moveUntimedItem(
    dayItems: ItineraryItem[],
    itemId: string,
    targetItemId: string,
    position: "before" | "after"
  ) {
    const sourceItem = dayItems.find((item) => item.id === itemId);

    if (!sourceItem || sourceItem.start_time) return;
    if (itemId === targetItemId) return;

    const remaining = dayItems.filter((item) => item.id !== itemId);
    const targetIndex = remaining.findIndex(
      (item) => item.id === targetItemId
    );

    if (targetIndex === -1) return;

    const insertIndex =
      position === "before" ? targetIndex : targetIndex + 1;

    remaining.splice(insertIndex, 0, sourceItem);

    const unchanged = remaining.every(
      (item, index) => item.id === dayItems[index]?.id
    );

    if (unchanged) return;

    void saveReorderedDay(sourceItem.day_id, remaining);
  }

  function handleDragStart(
    event: React.DragEvent<HTMLButtonElement>,
    item: ItineraryItem
  ) {
    if (!isAdmin || item.start_time || reordering) {
      event.preventDefault();
      return;
    }

    setDraggingItemId(item.id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", item.id);
  }

  function handleDragOver(
    event: React.DragEvent<HTMLDivElement>,
    item: ItineraryItem
  ) {
    if (!isAdmin || !draggingItemId || draggingItemId === item.id) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";

    const bounds = event.currentTarget.getBoundingClientRect();
    const position =
      event.clientY < bounds.top + bounds.height / 2 ? "before" : "after";

    setDropTarget({ itemId: item.id, position });
  }

  function handleDrop(
    event: React.DragEvent<HTMLDivElement>,
    dayItems: ItineraryItem[],
    targetItem: ItineraryItem
  ) {
    event.preventDefault();

    const draggedId =
      event.dataTransfer.getData("text/plain") || draggingItemId;

    if (!draggedId || !dropTarget) {
      setDraggingItemId(null);
      setDropTarget(null);
      return;
    }

    moveUntimedItem(
      dayItems,
      draggedId,
      targetItem.id,
      dropTarget.itemId === targetItem.id ? dropTarget.position : "before"
    );
  }

  async function saveActivity() {
    if (!form.activity_name.trim() || !formDayId) {
      setError("Please enter an activity name.");
      return;
    }

    if (
      form.duration_minutes &&
      (!Number.isInteger(Number(form.duration_minutes)) ||
        Number(form.duration_minutes) <= 0)
    ) {
      setError("Duration must be a positive whole number of minutes.");
      return;
    }

    if (
      form.budget_amount &&
      (!Number.isFinite(Number(form.budget_amount)) ||
        Number(form.budget_amount) < 0)
    ) {
      setError("Please enter a valid budget amount.");
      return;
    }

    if (
      form.is_flight &&
      (!form.start_time || !form.arrival_date || !form.arrival_time)
    ) {
      setError("Please enter the flight departure and arrival date/time.");
      return;
    }

    setSaving(true);
    setError("");

    const activityData = {
      day_id: formDayId,
      activity_name: form.activity_name.trim(),
      category: form.is_flight ? "transport" : form.category,
      start_time: form.start_time || null,
      duration_minutes: form.is_flight
        ? null
        : form.duration_minutes
          ? Number(form.duration_minutes)
          : null,
      start_timezone: form.start_timezone,
      is_flight: form.is_flight,
      arrival_date: form.is_flight ? form.arrival_date : null,
      arrival_time: form.is_flight ? form.arrival_time : null,
      arrival_timezone: form.is_flight ? form.arrival_timezone : null,
      location: form.location.trim() || null,
      address: form.address.trim() || null,
      google_maps_url: form.google_maps_url.trim() || null,
      budget_amount: form.budget_amount
        ? Number(form.budget_amount)
        : null,
      currency: validCurrency(form.currency),
      notes: form.notes.trim() || null,
    };

    let saveError;

    if (editingItemId) {
      const result = await supabase
        .from("itinerary_items")
        .update(activityData)
        .eq("id", editingItemId);

      saveError = result.error;
    } else {
      const existingDayItems = items.filter(
        (item) => item.day_id === formDayId
      );

      const nextSortOrder =
        Math.max(0, ...existingDayItems.map((item) => item.sort_order)) + 1;

      const result = await supabase
        .from("itinerary_items")
        .insert({
          ...activityData,
          status: "planned",
          sort_order: nextSortOrder,
        });

      saveError = result.error;
    }

    if (saveError) {
      setError(saveError.message);
      setSaving(false);
      return;
    }

    closeForm();
    await loadItinerary();
    setSaving(false);
  }

  async function deleteActivity(item: ItineraryItem) {
    const confirmed = window.confirm(
      `Delete "${item.activity_name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setError("");

    const { error: deleteError } = await supabase
      .from("itinerary_items")
      .delete()
      .eq("id", item.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    await loadItinerary();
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

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #DDE2D2",
    borderRadius: "9px",
    fontSize: "14px",
    boxSizing: "border-box",
    background: "#FFFFFF",
    color: "#394333",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "13px",
    fontWeight: 600,
    marginBottom: "6px",
    color: "#536448",
  };

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: "850px", margin: "0 auto" }}>
        <button
          onClick={() => {
            window.location.href = "/trips";
          }}
          style={{ ...buttonStyle, marginBottom: "25px" }}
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

        {loading ? (
          <p>Loading your itinerary...</p>
        ) : days.length === 0 ? (
          <div style={cardStyle}>
            No itinerary days have been added yet.
          </div>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "20px",
              }}
            >
              <p style={{ color: "#85877B", margin: 0 }}>
                {days.length} days planned for this trip
              </p>

              <div style={{ display: "flex", gap: "8px" }}>
                <button style={buttonStyle} onClick={expandAllDays}>
                  Expand All
                </button>
                <button style={buttonStyle} onClick={collapseAllDays}>
                  Collapse All
                </button>
              </div>
            </div>

            {days.map((day) => {
              const dayItems = sortActivities(
                items.filter((item) => item.day_id === day.id)
              );

              const dailyBudget = getDailyBudget(dayItems);
              const isCollapsed = collapsedDays.includes(day.id);

              const weatherLocation =
                day.location ||
                dayItems.find((item) => item.location)?.location ||
                trip?.destination ||
                "";

              return (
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

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                      marginTop: "10px",
                    }}
                  >
                    <h2 style={{ fontSize: "21px", margin: 0 }}>
                      {day.title || `Day ${day.day_number}`}
                    </h2>

                    <button
                      type="button"
                      onClick={() => toggleDay(day.id)}
                      disabled={formDayId === day.id}
                      style={{
                        ...buttonStyle,
                        whiteSpace: "nowrap",
                        opacity: formDayId === day.id ? 0.5 : 1,
                      }}
                    >
                      {isCollapsed ? "＋ Expand" : "－ Collapse"}
                    </button>
                  </div>

                  {day.location && (
                    <p style={{ color: "#71845E", fontSize: "14px" }}>
                      📍 {day.location}
                    </p>
                  )}

                  <WeatherCard
                    location={weatherLocation}
                    date={day.day_date}
                  />

                  {day.notes && (
                    <p style={{ fontSize: "13px", color: "#85877B" }}>
                      📝 {day.notes}
                    </p>
                  )}

                  {dailyBudget.length > 0 && (
                    <div
                      style={{
                        marginTop: "15px",
                        padding: "14px 16px",
                        background: "#F1F3E9",
                        border: "1px solid #E4E9D9",
                        borderRadius: "11px",
                      }}
                    >
                      <p
                        style={{
                          margin: "0 0 10px",
                          fontSize: "11px",
                          color: "#71845E",
                          fontWeight: 700,
                          letterSpacing: "1px",
                        }}
                      >
                        DAILY BUDGET
                      </p>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "18px 28px",
                        }}
                      >
                        {dailyBudget.map(([currency, amount]) => (
                          <div key={currency}>
                            <div
                              style={{
                                fontSize: "19px",
                                fontWeight: 700,
                                color: "#536448",
                              }}
                            >
                              {currency}{" "}
                              {amount.toLocaleString(undefined, {
                                minimumFractionDigits: 0,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {!isCollapsed && (
                    <>
                      <div
                        style={{
                          borderLeft: "2px solid #DDE4D2",
                          padding: "8px 0 8px 17px",
                          marginTop: "18px",
                        }}
                      >
                        {dayItems.length === 0 ? (
                          <p style={{ color: "#9A9A83", fontSize: "13px" }}>
                            No activities added yet.
                          </p>
                        ) : (
                          dayItems.map((item, index) => {
                            const categoryLabel =
                              categories.find(
                                (category) => category.value === item.category
                              )?.label ?? "📌 Other";

                            const endTime = getEndTime(
                              item.start_time,
                              item.duration_minutes
                            );

                            const isUntimed = !item.start_time;
                            const isDragging = draggingItemId === item.id;
                            const isDropBefore =
                              dropTarget?.itemId === item.id &&
                              dropTarget.position === "before";
                            const isDropAfter =
                              dropTarget?.itemId === item.id &&
                              dropTarget.position === "after";

                            return (
                              <div
                                key={item.id}
                                onDragOver={(event) =>
                                  handleDragOver(event, item)
                                }
                                onDrop={(event) =>
                                  handleDrop(event, dayItems, item)
                                }
                                onDragLeave={() => {
                                  if (dropTarget?.itemId === item.id) {
                                    setDropTarget(null);
                                  }
                                }}
                                style={{
                                  position: "relative",
                                  borderBottom: "1px solid #F0EFE8",
                                  borderTop: isDropBefore
                                    ? "3px solid #8CA477"
                                    : "3px solid transparent",
                                  padding: "15px 0",
                                  background: isDragging
                                    ? "#F5F7F0"
                                    : "transparent",
                                  opacity: isDragging ? 0.45 : 1,
                                  transition: "background 0.15s ease",
                                }}
                              >
                                {isDropAfter && (
                                  <div
                                    style={{
                                      position: "absolute",
                                      bottom: 0,
                                      left: 0,
                                      right: 0,
                                      height: "3px",
                                      background: "#8CA477",
                                    }}
                                  />
                                )}

                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: "12px",
                                    flexWrap: "wrap",
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      flex: 1,
                                      minWidth: "180px",
                                      gap: "9px",
                                    }}
                                  >
                                    {isAdmin && isUntimed && (
                                      <div
                                        style={{
                                          display: "flex",
                                          flexDirection: "column",
                                          alignItems: "center",
                                          gap: "5px",
                                          flexShrink: 0,
                                          paddingTop: "1px",
                                        }}
                                      >
                                        <button
                                          type="button"
                                          draggable={!reordering}
                                          disabled={reordering}
                                          onDragStart={(event) =>
                                            handleDragStart(event, item)
                                          }
                                          onDragEnd={() => {
                                            setDraggingItemId(null);
                                            setDropTarget(null);
                                          }}
                                          title="Drag to change activity order"
                                          aria-label={`Drag ${item.activity_name} to change its order`}
                                          style={{
                                            border: "1px solid #DDE2D2",
                                            borderRadius: "7px",
                                            background: "#F5F7F0",
                                            color: "#71845E",
                                            cursor: reordering
                                              ? "wait"
                                              : "grab",
                                            padding: "6px 8px",
                                            fontSize: "17px",
                                            lineHeight: 1,
                                            touchAction: "none",
                                          }}
                                        >
                                          ⠿
                                        </button>

                                        <div
                                          style={{
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: "3px",
                                          }}
                                        >
                                          <button
                                            type="button"
                                            disabled={
                                              reordering || index === 0
                                            }
                                            onClick={() => {
                                              if (index > 0) {
                                                moveUntimedItem(
                                                  dayItems,
                                                  item.id,
                                                  dayItems[index - 1].id,
                                                  "before"
                                                );
                                              }
                                            }}
                                            title="Move up"
                                            style={{
                                              ...buttonStyle,
                                              padding: "3px 7px",
                                              fontSize: "11px",
                                              opacity:
                                                reordering || index === 0
                                                  ? 0.35
                                                  : 1,
                                            }}
                                          >
                                            ↑
                                          </button>

                                          <button
                                            type="button"
                                            disabled={
                                              reordering ||
                                              index === dayItems.length - 1
                                            }
                                            onClick={() => {
                                              if (
                                                index < dayItems.length - 1
                                              ) {
                                                moveUntimedItem(
                                                  dayItems,
                                                  item.id,
                                                  dayItems[index + 1].id,
                                                  "after"
                                                );
                                              }
                                            }}
                                            title="Move down"
                                            style={{
                                              ...buttonStyle,
                                              padding: "3px 7px",
                                              fontSize: "11px",
                                              opacity:
                                                reordering ||
                                                index === dayItems.length - 1
                                                  ? 0.35
                                                  : 1,
                                            }}
                                          >
                                            ↓
                                          </button>
                                        </div>
                                      </div>
                                    )}

                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: "8px",
                                          flexWrap: "wrap",
                                          marginBottom: "7px",
                                        }}
                                      >
                                        <span
                                          style={{
                                            background: item.is_flight
                                              ? "#FFF0D9"
                                              : "#F1F2E9",
                                            color: item.is_flight
                                              ? "#A36B28"
                                              : "#71845E",
                                            padding: "5px 9px",
                                            borderRadius: "7px",
                                            fontSize: "12px",
                                            fontWeight: 700,
                                          }}
                                        >
                                          {item.is_flight
                                            ? `✈ ${formatTime(item.start_time)} → ${formatTime(item.arrival_time)}`
                                            : item.start_time
                                              ? endTime
                                                ? `${formatTime(item.start_time)} – ${endTime.time}${endTime.nextDay ? " (+1 day)" : ""}`
                                                : formatTime(item.start_time)
                                              : "Time not set"}
                                        </span>

                                        <span
                                          style={{
                                            fontSize: "11px",
                                            color: "#A0A08E",
                                          }}
                                        >
                                          {item.is_flight
                                            ? "✈ Flight"
                                            : categoryLabel}
                                        </span>
                                      </div>

                                      {item.is_flight && (
                                        <div
                                          style={{
                                            fontSize: "12px",
                                            color: "#85877B",
                                            marginBottom: "8px",
                                            lineHeight: 1.7,
                                          }}
                                        >
                                          <div>
                                            Departure:{" "}
                                            {formatDate(day.day_date)} ·{" "}
                                            {formatTime(item.start_time)}
                                          </div>
                                          <div>
                                            {getTimezoneLabel(
                                              item.start_timezone
                                            )}
                                          </div>
                                          <div style={{ marginTop: "5px" }}>
                                            Arrival:{" "}
                                            {item.arrival_date
                                              ? formatDate(item.arrival_date)
                                              : "Date not set"}{" "}
                                            · {formatTime(item.arrival_time)}
                                          </div>
                                          <div>
                                            {getTimezoneLabel(
                                              item.arrival_timezone
                                            )}
                                          </div>
                                        </div>
                                      )}

                                      {!item.is_flight && (
                                        <p
                                          style={{
                                            fontSize: "11px",
                                            color: "#A0A08E",
                                            margin: "0 0 7px",
                                          }}
                                        >
                                          🌐{" "}
                                          {getTimezoneLabel(item.start_timezone)}
                                        </p>
                                      )}

                                      <p
                                        style={{
                                          margin: "0 0 6px",
                                          fontSize: "16px",
                                          fontWeight: 700,
                                        }}
                                      >
                                        {index + 1}. {item.activity_name}
                                      </p>

                                      <p
                                        style={{
                                          color: "#8B907E",
                                          fontSize: "12px",
                                          margin: "0 0 8px",
                                        }}
                                      >
                                        {item.duration_minutes
                                          ? `⏱ ${item.duration_minutes} min`
                                          : ""}
                                        {item.budget_amount !== null
                                          ? ` · ${item.currency} ${Number(
                                              item.budget_amount
                                            ).toLocaleString()}`
                                          : ""}
                                      </p>

                                      {item.location && (
                                        <p
                                          style={{
                                            fontSize: "13px",
                                            color: "#71845E",
                                            margin: "4px 0",
                                          }}
                                        >
                                          📍 {item.location}
                                        </p>
                                      )}

                                      {item.address && (
                                        <p
                                          style={{
                                            fontSize: "12px",
                                            color: "#85877B",
                                            margin: "4px 0",
                                          }}
                                        >
                                          {item.address}
                                        </p>
                                      )}

                                      {item.google_maps_url && (
                                        <a
                                          href={item.google_maps_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{
                                            color: "#71845E",
                                            fontSize: "12px",
                                            fontWeight: 600,
                                          }}
                                        >
                                          🗺️ Open in Google Maps ↗
                                        </a>
                                      )}

                                      {item.notes && (
                                        <p
                                          style={{
                                            fontSize: "12px",
                                            color: "#85877B",
                                            margin: "7px 0 0",
                                          }}
                                        >
                                          📝 {item.notes}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  {isAdmin && (
                                    <div
                                      style={{
                                        display: "flex",
                                        gap: "7px",
                                        alignItems: "flex-start",
                                      }}
                                    >
                                      <button
                                        style={buttonStyle}
                                        onClick={() => openEditForm(item)}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        style={{
                                          ...buttonStyle,
                                          color: "#A34E42",
                                          borderColor: "#EAD5D0",
                                        }}
                                        onClick={() => deleteActivity(item)}
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {isAdmin && (
                        <>
                          {reordering && (
                            <p
                              style={{
                                color: "#71845E",
                                fontSize: "12px",
                                marginTop: "10px",
                              }}
                            >
                              Saving activity order...
                            </p>
                          )}

                          <button
                            onClick={() => openAddForm(day.id)}
                            style={{
                              ...buttonStyle,
                              background: "#E9EDDF",
                              border: "none",
                              marginTop: "15px",
                            }}
                          >
                            + Add Activity
                          </button>
                        </>
                      )}
                    </>
                  )}

                  {formDayId === day.id && isAdmin && (
                    <div
                      style={{
                        marginTop: "18px",
                        padding: "18px",
                        background: "#F8F8F2",
                        border: "1px solid #EAE8DC",
                        borderRadius: "12px",
                      }}
                    >
                      <h3 style={{ fontSize: "17px", marginTop: 0 }}>
                        {editingItemId ? "Edit Activity" : "Add New Activity"}
                      </h3>

                      <div style={{ display: "grid", gap: "13px" }}>
                        <div>
                          <label style={labelStyle}>Activity Name *</label>
                          <input
                            style={inputStyle}
                            value={form.activity_name}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                activity_name: e.target.value,
                              })
                            }
                            placeholder="e.g. Shanghai to Osaka Flight"
                          />
                        </div>

                        <div>
                          <label style={labelStyle}>Category</label>
                          <select
                            style={inputStyle}
                            value={form.category}
                            disabled={form.is_flight}
                            onChange={(e) =>
                              setForm({ ...form, category: e.target.value })
                            }
                          >
                            {categories.map((category) => (
                              <option
                                key={category.value}
                                value={category.value}
                              >
                                {category.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "9px",
                            fontSize: "14px",
                            fontWeight: 600,
                            color: "#536448",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={form.is_flight}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                is_flight: e.target.checked,
                                category: e.target.checked
                                  ? "transport"
                                  : "activity",
                                duration_minutes: e.target.checked
                                  ? ""
                                  : form.duration_minutes,
                              })
                            }
                          />
                          This is an international flight
                        </label>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "repeat(auto-fit, minmax(150px, 1fr))",
                            gap: "12px",
                          }}
                        >
                          <div>
                            <label style={labelStyle}>
                              {form.is_flight
                                ? "Departure Time"
                                : "Start Time"}
                            </label>
                            <input
                              type="time"
                              style={inputStyle}
                              value={form.start_time}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  start_time: e.target.value,
                                })
                              }
                            />
                          </div>

                          {!form.is_flight && (
                            <div>
                              <label style={labelStyle}>
                                Duration (minutes)
                              </label>
                              <input
                                type="number"
                                min="1"
                                step="1"
                                style={inputStyle}
                                value={form.duration_minutes}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    duration_minutes: e.target.value,
                                  })
                                }
                                placeholder="e.g. 120"
                              />
                            </div>
                          )}
                        </div>

                        <div>
                          <label style={labelStyle}>
                            {form.is_flight
                              ? "Departure Timezone"
                              : "Activity Timezone"}
                          </label>
                          <select
                            style={inputStyle}
                            value={form.start_timezone}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                start_timezone: e.target.value,
                              })
                            }
                          >
                            {timezones.map((zone) => (
                              <option key={zone.value} value={zone.value}>
                                {zone.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {form.is_flight && (
                          <div
                            style={{
                              padding: "15px",
                              background: "#FFF9EF",
                              border: "1px solid #F0E4CF",
                              borderRadius: "10px",
                              display: "grid",
                              gap: "13px",
                            }}
                          >
                            <strong style={{ fontSize: "14px" }}>
                              ✈ Arrival Details
                            </strong>

                            <div>
                              <label style={labelStyle}>Arrival Date</label>
                              <input
                                type="date"
                                style={inputStyle}
                                value={form.arrival_date}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    arrival_date: e.target.value,
                                  })
                                }
                              />
                            </div>

                            <div>
                              <label style={labelStyle}>Arrival Time</label>
                              <input
                                type="time"
                                style={inputStyle}
                                value={form.arrival_time}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    arrival_time: e.target.value,
                                  })
                                }
                              />
                            </div>

                            <div>
                              <label style={labelStyle}>
                                Arrival Timezone
                              </label>
                              <select
                                style={inputStyle}
                                value={form.arrival_timezone}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    arrival_timezone: e.target.value,
                                  })
                                }
                              >
                                {timezones.map((zone) => (
                                  <option key={zone.value} value={zone.value}>
                                    {zone.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        )}

                        <div>
                          <label style={labelStyle}>Location</label>
                          <input
                            style={inputStyle}
                            value={form.location}
                            onChange={(e) =>
                              setForm({ ...form, location: e.target.value })
                            }
                            placeholder="e.g. Shanghai → Osaka"
                          />
                        </div>

                        <div>
                          <label style={labelStyle}>Address</label>
                          <input
                            style={inputStyle}
                            value={form.address}
                            onChange={(e) =>
                              setForm({ ...form, address: e.target.value })
                            }
                            placeholder="Full address"
                          />
                        </div>

                        <div>
                          <label style={labelStyle}>Google Maps URL</label>
                          <input
                            type="url"
                            style={inputStyle}
                            value={form.google_maps_url}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                google_maps_url: e.target.value,
                              })
                            }
                            placeholder="Paste Google Maps link"
                          />
                        </div>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "minmax(0, 2fr) minmax(100px, 1fr)",
                            gap: "12px",
                          }}
                        >
                          <div>
                            <label style={labelStyle}>Budget Amount</label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              style={inputStyle}
                              value={form.budget_amount}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  budget_amount: e.target.value,
                                })
                              }
                              placeholder="e.g. 1500"
                            />
                          </div>

                          <div>
                            <label style={labelStyle}>Currency</label>
                            <select
                              style={inputStyle}
                              value={form.currency}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  currency: e.target.value,
                                })
                              }
                            >
                              {currencies.map((currency) => (
                                <option
                                  key={currency.value}
                                  value={currency.value}
                                >
                                  {currency.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label style={labelStyle}>Notes</label>
                          <textarea
                            style={{
                              ...inputStyle,
                              minHeight: "75px",
                              resize: "vertical",
                            }}
                            value={form.notes}
                            onChange={(e) =>
                              setForm({ ...form, notes: e.target.value })
                            }
                            placeholder="Additional information..."
                          />
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: "9px",
                          marginTop: "17px",
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          onClick={saveActivity}
                          disabled={saving}
                          style={{
                            ...buttonStyle,
                            background: "#71845E",
                            color: "#FFFFFF",
                            border: "none",
                            opacity: saving ? 0.6 : 1,
                          }}
                        >
                          {saving
                            ? "Saving..."
                            : editingItemId
                              ? "Save Changes"
                              : "Add Activity"}
                        </button>

                        <button
                          onClick={closeForm}
                          disabled={saving}
                          style={buttonStyle}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </>
        )}
      </div>
    </main>
  );
}
