
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../utils/supabase/client";

type Trip = {
  id: string;
  name: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  traveller_count: number | null;
  status: string | null;
};

type Expense = {
  amount: number;
  currency: string;
};

type QuickLink = {
  icon: string;
  title: string;
  subtitle: string;
};

export default function Home() {
  const supabase = useMemo(() => createClient(), []);

  const [nickname, setNickname] = useState("");
  const [trip, setTrip] = useState<Trip | null>(null);
  const [daysLeft, setDaysLeft] = useState<number | null>(null);

  const [packingTotal, setPackingTotal] = useState(0);
  const [packingDone, setPackingDone] = useState(0);

  const [totalBudget, setTotalBudget] = useState<number | null>(null);
  const [budgetCurrency, setBudgetCurrency] = useState("JPY");
  const [expenses, setExpenses] = useState<Expense[]>([]);

  const [researchCount, setResearchCount] = useState(0);
  const [wishlistCount, setWishlistCount] = useState(0);

  const [packingHref, setPackingHref] = useState("");
  const [loading, setLoading] = useState(true);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const today = new Date();
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("nickname, role")
        .eq("id", user.id)
        .maybeSingle();

      setNickname(profile?.nickname || "");

      const { data: tripData, error: tripError } = await supabase
        .from("trips")
        .select(
          "id, name, destination, start_date, end_date, traveller_count, status"
        )
        .order("start_date", { ascending: true });

      if (tripError) {
        console.error("Unable to load trips:", tripError);
        setLoading(false);
        return;
      }

      const availableTrips = tripData || [];

      const upcomingTrips = availableTrips.filter(
        (item) =>
          item.start_date &&
          item.start_date >= todayString &&
          item.status !== "completed"
      );

      const selectedTrip =
        upcomingTrips[0] || availableTrips[0] || null;

      setTrip(selectedTrip);

      if (!selectedTrip) {
        setLoading(false);
        return;
      }

      setPackingHref(
        profile?.role === "admin"
          ? "/packing"
          : `/trips/${selectedTrip.id}/packing`
      );

      if (selectedTrip.start_date) {
        const [year, month, day] = selectedTrip.start_date
          .split("-")
          .map(Number);

        const targetDate = new Date(year, month - 1, day);
        const currentDate = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate()
        );

        const difference = Math.ceil(
          (targetDate.getTime() - currentDate.getTime()) / 86400000
        );

        setDaysLeft(difference);
      } else {
        setDaysLeft(null);
      }

      const [
        packingResult,
        budgetResult,
        expenseResult,
        researchResult,
      ] = await Promise.all([
        supabase
          .from("personal_trip_packing_items")
          .select("is_packed")
          .eq("trip_id", selectedTrip.id)
          .eq("user_id", user.id),

        supabase
          .from("trip_budgets")
          .select("total_budget, currency")
          .eq("trip_id", selectedTrip.id)
          .eq("user_id", user.id)
          .maybeSingle(),

        supabase
          .from("trip_expenses")
          .select("amount, currency")
          .eq("trip_id", selectedTrip.id)
          .eq("user_id", user.id),

        supabase
          .from("trip_research")
          .select("item_type")
          .eq("trip_id", selectedTrip.id)
          .eq("user_id", user.id),
      ]);

      if (packingResult.error) {
        console.error("Unable to load packing:", packingResult.error);
      } else {
        const packingItems = packingResult.data || [];
        setPackingTotal(packingItems.length);
        setPackingDone(
          packingItems.filter((item) => item.is_packed).length
        );
      }

      if (budgetResult.error) {
        console.error("Unable to load budget:", budgetResult.error);
      } else if (budgetResult.data) {
        setTotalBudget(Number(budgetResult.data.total_budget));
        setBudgetCurrency(budgetResult.data.currency || "JPY");
      }

      if (expenseResult.error) {
        console.error("Unable to load expenses:", expenseResult.error);
      } else {
        setExpenses(
          (expenseResult.data || []).map((item) => ({
            amount: Number(item.amount),
            currency: item.currency || "JPY",
          }))
        );
      }

      if (researchResult.error) {
        console.error("Unable to load research:", researchResult.error);
      } else {
        const savedItems = researchResult.data || [];

        setResearchCount(
          savedItems.filter((item) => item.item_type === "research").length
        );

        setWishlistCount(
          savedItems.filter((item) => item.item_type === "wishlist").length
        );
      }

      setLoading(false);
    }

    loadDashboard();
  }, [supabase, todayString]);

  // Back to Top: show after scrolling down 300px.
  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const packingProgress =
    packingTotal > 0
      ? Math.round((packingDone / packingTotal) * 100)
      : 0;

  const spentInBudgetCurrency = expenses
    .filter(
      (expense) =>
        expense.currency.toUpperCase() === budgetCurrency.toUpperCase()
    )
    .reduce((total, expense) => total + expense.amount, 0);

  const formatDate = (date: string | null) => {
    if (!date) return "Date not set";

    const [year, month, day] = date.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatMoney = (amount: number, currency: string) =>
    `${currency} ${amount.toLocaleString("en-MY", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const quickLinks: QuickLink[] = [
    {
      icon: "✈️",
      title: "My Trips",
      subtitle: "Manage our family trips",
    },
    {
      icon: "🗓️",
      title: "My Itinerary",
      subtitle: "Daily travel plans",
    },
    {
      icon: "💰",
      title: "Budget Tracker",
      subtitle: "Manage my expenses",
    },
    {
      icon: "🧳",
      title: "Packing List",
      subtitle: "My packing checklist",
    },
    {
      icon: "📍",
      title: "Travel Map",
      subtitle: "Places to explore",
    },
    {
      icon: "🔖",
      title: "Research & Wishlist",
      subtitle: "My saved places and ideas",
    },
    {
      icon: "👨‍👩‍👧‍👦",
      title: "Family Members",
      subtitle: "Our travel team",
    },
  ];

  const sidebarLinks = [
    ["🏡", "Home"],
    ["✈️", "My Trips"],
    ["🗺️", "Travel Map"],
    ["💰", "Budget"],
    ["🧳", "Packing List"],
    ["🔖", "Research"],
    ["👨‍👩‍👧‍👦", "Family"],
  ];

  const navigateTo = (destination: string) => {
    if (destination) {
      window.location.assign(destination);
    }
  };

  const getDestination = (title: string): string => {
    const destinations: Record<string, string> = {
      "My Trips": "/trips",
      "My Itinerary": trip
        ? `/trips/${trip.id}/itinerary`
        : "",
      "Budget Tracker": "/budget",
      Budget: "/budget",
      "Packing List": packingHref,
      "Travel Map": "/travel-map",
      "Research & Wishlist": "/research",
      Research: "/research",
      "Family Members": "/family",
      Family: "/family",
    };

    return destinations[title] ?? "";
  };

  const handleQuickLink = (title: string) => {
    navigateTo(getDestination(title));
  };

  const handleSidebarLink = (label: string) => {
    navigateTo(getDestination(label));
  };

  const isLinkReady = (title: string) => {
    if (title === "Packing List") return Boolean(packingHref);
    if (title === "My Itinerary") return Boolean(trip);
    return true;
  };

  return (
    <>
      <style jsx>{`
        .dashboard-layout {
          max-width: 1400px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: minmax(190px, 220px) minmax(0, 1fr);
          gap: 28px;
        }

        .dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 28px;
        }

        .back-to-top {
          display: none;
        }

        @media (max-width: 768px) {
          .dashboard-layout {
            grid-template-columns: minmax(0, 1fr);
            gap: 0;
          }

          .dashboard-sidebar {
            display: none !important;
          }

          .dashboard-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
            margin-bottom: 22px;
          }

          .dashboard-header h1 {
            font-size: 25px !important;
            overflow-wrap: anywhere;
          }

          .dashboard-header .family-badge {
            align-self: flex-start;
          }

          .dashboard-main {
            width: 100%;
            min-width: 0;
          }

          .back-to-top {
            display: flex;
            position: fixed;
            right: 20px;
            bottom: 24px;
            width: 46px;
            height: 46px;
            align-items: center;
            justify-content: center;
            border: none;
            border-radius: 50%;
            background: #71845E;
            color: #FFFFFF;
            font-size: 25px;
            font-weight: 800;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            cursor: pointer;
            z-index: 999;
            transition: transform 0.2s, background 0.2s;
          }

          .back-to-top:active {
            transform: scale(0.92);
          }
        }

        @media (max-width: 480px) {
          .dashboard-main-title {
            font-size: 11px !important;
          }

          .dashboard-header h1 {
            font-size: 23px !important;
          }
        }
      `}</style>

      <main
        style={{
          minHeight: "100vh",
          background: "#FFFDF6",
          color: "#49483F",
          padding: "28px",
        }}
      >
        <div className="dashboard-layout">
          <aside
            className="dashboard-sidebar"
            style={{
              background: "#F5F1E6",
              borderRadius: "24px",
              padding: "24px 16px",
              minHeight: "calc(100vh - 56px)",
            }}
          >
            <div style={{ fontSize: "28px", marginBottom: "8px" }}>
              ✈️
            </div>

            <div
              style={{
                fontSize: "19px",
                fontWeight: 800,
                color: "#64764F",
                lineHeight: 1.3,
              }}
            >
              My Little
              <br />
              Travel World
            </div>

            <p
              style={{
                fontSize: "11px",
                color: "#999487",
                marginTop: "8px",
              }}
            >
              OUR FAMILY TRAVEL HUB
            </p>

            <div
              style={{
                height: "1px",
                background: "#E3DDCF",
                margin: "24px 0",
              }}
            />

            <p
              style={{
                fontSize: "11px",
                color: "#999487",
                fontWeight: 800,
              }}
            >
              MAIN MENU
            </p>

            {sidebarLinks.map(([icon, label], index) => {
              const ready = isLinkReady(label);

              return (
                <div
                  key={label}
                  onClick={() => ready && handleSidebarLink(label)}
                  role="link"
                  tabIndex={ready ? 0 : -1}
                  onKeyDown={(event) => {
                    if (
                      ready &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      handleSidebarLink(label);
                    }
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "12px",
                    marginTop: "5px",
                    borderRadius: "12px",
                    background: index === 0 ? "#E5EBD9" : "transparent",
                    color: index === 0 ? "#64764F" : "#777366",
                    fontWeight: index === 0 ? 800 : 600,
                    fontSize: "13px",
                    cursor: ready ? "pointer" : "default",
                    opacity: ready ? 1 : 0.55,
                  }}
                >
                  <span>{icon}</span>
                  {label}
                </div>
              );
            })}

            <div
              style={{
                marginTop: "45px",
                padding: "14px",
                borderRadius: "16px",
                background: "#FFFDF6",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: "25px" }}>🌿</div>

              <p
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#64764F",
                  margin: "8px 0 4px",
                }}
              >
                Collect moments,
                <br />
                not things.
              </p>

              <p
                style={{
                  fontSize: "10px",
                  color: "#999487",
                  margin: 0,
                }}
              >
                Every journey is a little story.
              </p>
            </div>
          </aside>

          <section className="dashboard-main" style={{ minWidth: 0 }}>
            <header className="dashboard-header">
              <div style={{ minWidth: 0, width: "100%" }}>
                <p
                  className="dashboard-main-title"
                  style={{
                    color: "#999487",
                    fontSize: "12px",
                    margin: "0 0 5px",
                  }}
                >
                  YOUR FAMILY'S LITTLE ADVENTURES
                </p>

                <h1
                  style={{
                    fontSize: "28px",
                    color: "#64764F",
                    margin: 0,
                    fontWeight: 800,
                    lineHeight: 1.3,
                  }}
                >
                  Welcome{nickname ? `, ${nickname}` : ""}! 🌷
                </h1>

                <p style={{ color: "#999487", fontSize: "13px" }}>
                  Every journey starts with a little plan.
                </p>
              </div>

              <div
                className="family-badge"
                style={{
                  background: "#F5F1E6",
                  padding: "10px 16px",
                  borderRadius: "30px",
                  fontSize: "12px",
                  color: "#64764F",
                  fontWeight: 700,
                }}
              >
                👨‍👩‍👧‍👦 Our Family Hub
              </div>
            </header>

            {loading && (
              <div
                style={{
                  background: "#FFFFFF",
                  padding: "24px",
                  borderRadius: "18px",
                  marginBottom: "24px",
                  color: "#85877B",
                }}
              >
                Loading your travel dashboard...
              </div>
            )}

            {!loading && !trip && (
              <div
                style={{
                  background: "#FFFFFF",
                  padding: "28px",
                  borderRadius: "20px",
                  border: "1px solid #EAE5D9",
                  marginBottom: "24px",
                }}
              >
                <h2 style={{ color: "#64764F", marginTop: 0 }}>
                  No trips yet 🌱
                </h2>

                <p style={{ color: "#999487", fontSize: "13px" }}>
                  Create or join a trip to start planning your next adventure.
                </p>

                <button
                  onClick={() => navigateTo("/trips")}
                  style={primaryButtonStyle}
                >
                  Go to My Trips
                </button>
              </div>
            )}

            {trip && (
              <>
                <div
                  style={{
                    background: "linear-gradient(120deg, #E9EEDC, #F8EED4)",
                    borderRadius: "24px",
                    padding: "28px",
                    marginBottom: "24px",
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#64764F",
                      fontWeight: 800,
                    }}
                  >
                    ✨ NEXT ADVENTURE
                  </div>

                  <h2
                    style={{
                      fontSize: "27px",
                      color: "#536747",
                      margin: "10px 0 5px",
                    }}
                  >
                    {trip.name}
                  </h2>

                  <p style={{ fontSize: "13px", color: "#777366" }}>
                    {trip.destination || "Destination not set"}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      gap: "22px",
                      flexWrap: "wrap",
                      marginTop: "22px",
                    }}
                  >
                    <div>
                      <div style={eyebrowStyle}>TRAVEL DATES</div>
                      <strong style={{ fontSize: "14px" }}>
                        {formatDate(trip.start_date)} – {formatDate(trip.end_date)}
                      </strong>
                    </div>

                    <div>
                      <div style={eyebrowStyle}>TRAVELLERS</div>
                      <strong style={{ fontSize: "14px" }}>
                        {trip.traveller_count ?? "—"} People
                      </strong>
                    </div>

                    <div>
                      <div style={eyebrowStyle}>COUNTDOWN</div>
                      <strong style={{ fontSize: "14px" }}>
                        {daysLeft === null
                          ? "Not set"
                          : daysLeft > 0
                            ? `${daysLeft} days to go!`
                            : daysLeft === 0
                              ? "Trip starts today!"
                              : "Trip has started"}
                      </strong>
                    </div>
                  </div>

                  <div
                    style={{
                      position: "absolute",
                      right: "30px",
                      top: "20px",
                      fontSize: "65px",
                    }}
                  >
                    🗾
                  </div>

                  <button
                    onClick={() => navigateTo(`/trips/${trip.id}/itinerary`)}
                    style={{
                      ...primaryButtonStyle,
                      marginTop: "22px",
                    }}
                  >
                    View Itinerary →
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: "14px",
                    marginBottom: "28px",
                  }}
                >
                  <SummaryCard
                    icon="✈️"
                    number="1"
                    label="Selected Trip"
                  />

                  <SummaryCard
                    icon="📍"
                    number={
                      trip.destination
                        ? trip.destination.split(",").length.toString()
                        : "—"
                    }
                    label="Destination"
                  />

                  <SummaryCard
                    icon="👨‍👩‍👧‍👦"
                    number={String(trip.traveller_count ?? "—")}
                    label="Travellers"
                  />

                  <SummaryCard
                    icon="🧳"
                    number={`${packingProgress}%`}
                    label="My Packing Progress"
                  />
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "14px",
                    marginBottom: "28px",
                  }}
                >
                  <div style={infoCardStyle}>
                    <div style={{ fontSize: "22px" }}>💰</div>
                    <h3 style={cardHeadingStyle}>My Budget</h3>

                    <div
                      style={{
                        fontSize: "19px",
                        fontWeight: 800,
                        color: "#64764F",
                        marginTop: "12px",
                      }}
                    >
                      {totalBudget === null
                        ? "Not set"
                        : formatMoney(totalBudget, budgetCurrency)}
                    </div>

                    <p style={mutedTextStyle}>
                      Spent: {formatMoney(spentInBudgetCurrency, budgetCurrency)}
                    </p>

                    {totalBudget !== null && (
                      <div style={progressTrackStyle}>
                        <div
                          style={{
                            height: "100%",
                            width: `${
                              totalBudget > 0
                                ? Math.min(
                                    100,
                                    (spentInBudgetCurrency / totalBudget) * 100
                                  )
                                : 0
                            }%`,
                            background: "#D6A85F",
                            borderRadius: "20px",
                          }}
                        />
                      </div>
                    )}

                    <button
                      onClick={() => navigateTo("/budget")}
                      style={textButtonStyle}
                    >
                      View Budget →
                    </button>
                  </div>

                  <div style={infoCardStyle}>
                    <div style={{ fontSize: "22px" }}>🧳</div>
                    <h3 style={cardHeadingStyle}>My Packing List</h3>

                    <div
                      style={{
                        fontSize: "19px",
                        fontWeight: 800,
                        color: "#64764F",
                        marginTop: "12px",
                      }}
                    >
                      {packingDone} / {packingTotal} packed
                    </div>

                    <p style={mutedTextStyle}>
                      {packingTotal === 0
                        ? "Your personal list is empty."
                        : `${packingProgress}% completed`}
                    </p>

                    <div style={progressTrackStyle}>
                      <div
                        style={{
                          height: "100%",
                          width: `${packingProgress}%`,
                          background: "#8B9B72",
                          borderRadius: "20px",
                        }}
                      />
                    </div>

                    <button
                      onClick={() => navigateTo(packingHref)}
                      style={textButtonStyle}
                    >
                      View Packing List →
                    </button>
                  </div>

                  <div style={infoCardStyle}>
                    <div style={{ fontSize: "22px" }}>🔖</div>
                    <h3 style={cardHeadingStyle}>Research & Wishlist</h3>

                    <div
                      style={{
                        display: "flex",
                        gap: "18px",
                        marginTop: "12px",
                      }}
                    >
                      <div>
                        <div style={metricNumberStyle}>{researchCount}</div>
                        <div style={mutedTextStyle}>Research</div>
                      </div>

                      <div>
                        <div style={metricNumberStyle}>{wishlistCount}</div>
                        <div style={mutedTextStyle}>Wishlist</div>
                      </div>
                    </div>

                    <button
                      onClick={() => navigateTo("/research")}
                      style={textButtonStyle}
                    >
                      View Saved Items →
                    </button>
                  </div>
                </div>
              </>
            )}

            <div style={{ marginBottom: "28px" }}>
              <h2 style={{ fontSize: "18px", color: "#64764F" }}>
                Quick Access 🌼
              </h2>

              <p style={{ fontSize: "12px", color: "#999487" }}>
                Everything we need for our next adventure.
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                  gap: "14px",
                }}
              >
                {quickLinks.map((item) => {
                  const ready = isLinkReady(item.title);

                  return (
                    <div
                      key={item.title}
                      onClick={() => ready && handleQuickLink(item.title)}
                      role="link"
                      tabIndex={ready ? 0 : -1}
                      onKeyDown={(event) => {
                        if (
                          ready &&
                          (event.key === "Enter" || event.key === " ")
                        ) {
                          event.preventDefault();
                          handleQuickLink(item.title);
                        }
                      }}
                      style={{
                        background: "#FFFFFF",
                        border: "1px solid #EAE5D9",
                        borderRadius: "18px",
                        padding: "18px",
                        cursor: ready ? "pointer" : "default",
                        opacity: ready ? 1 : 0.55,
                        transition: "transform 0.2s, box-shadow 0.2s",
                      }}
                      onMouseEnter={(event) => {
                        if (ready) {
                          event.currentTarget.style.transform = "translateY(-3px)";
                          event.currentTarget.style.boxShadow =
                            "0 6px 18px rgba(100, 118, 79, 0.12)";
                        }
                      }}
                      onMouseLeave={(event) => {
                        event.currentTarget.style.transform = "translateY(0)";
                        event.currentTarget.style.boxShadow = "none";
                      }}
                    >
                      <div style={{ fontSize: "25px" }}>{item.icon}</div>

                      <div
                        style={{
                          fontSize: "14px",
                          fontWeight: 800,
                          color: "#64764F",
                          marginTop: "10px",
                        }}
                      >
                        {item.title}
                      </div>

                      <div
                        style={{
                          fontSize: "11px",
                          color: "#999487",
                          marginTop: "4px",
                        }}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {trip && (
              <div
                style={{
                  background: "#F5F1E6",
                  borderRadius: "20px",
                  padding: "22px",
                  marginBottom: "24px",
                }}
              >
                <h2
                  style={{
                    fontSize: "17px",
                    color: "#64764F",
                    margin: "0 0 6px",
                  }}
                >
                  {trip.name} Preparation 🌱
                </h2>

                <p
                  style={{
                    fontSize: "12px",
                    color: "#999487",
                    marginTop: 0,
                  }}
                >
                  Your personal packing progress.
                </p>

                <div style={progressTrackStyle}>
                  <div
                    style={{
                      width: `${packingProgress}%`,
                      height: "100%",
                      background: "#8B9B72",
                      borderRadius: "20px",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "11px",
                    color: "#999487",
                    marginTop: "8px",
                  }}
                >
                  <span>{packingDone} of {packingTotal} items packed</span>
                  <strong>{packingProgress}%</strong>
                </div>
              </div>
            )}

            <footer
              style={{
                textAlign: "center",
                color: "#AAA493",
                fontSize: "11px",
                padding: "16px",
              }}
            >
              Made with ♡ for our little family adventures
            </footer>
          </section>
        </div>

        {showBackToTop && (
          <button
            className="back-to-top"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: "smooth",
              })
            }
            aria-label="Back to top"
            title="Back to top"
          >
            ↑
          </button>
        )}
      </main>
    </>
  );
}

function SummaryCard({
  icon,
  number,
  label,
}: {
  icon: string;
  number: string;
  label: string;
}) {
  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #EAE5D9",
        borderRadius: "18px",
        padding: "18px",
      }}
    >
      <div style={{ fontSize: "22px" }}>{icon}</div>

      <div
        style={{
          fontSize: "25px",
          fontWeight: 800,
          color: "#64764F",
          marginTop: "8px",
        }}
      >
        {number}
      </div>

      <div style={{ fontSize: "12px", color: "#999487" }}>
        {label}
      </div>
    </div>
  );
}

const eyebrowStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "#88836F",
  marginBottom: "4px",
};

const infoCardStyle: React.CSSProperties = {
  background: "#FFFFFF",
  border: "1px solid #EAE5D9",
  borderRadius: "18px",
  padding: "20px",
};

const cardHeadingStyle: React.CSSProperties = {
  fontSize: "15px",
  color: "#64764F",
  margin: "10px 0 0",
};

const mutedTextStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "#999487",
  marginTop: "7px",
};

const metricNumberStyle: React.CSSProperties = {
  fontSize: "23px",
  fontWeight: 800,
  color: "#64764F",
};

const progressTrackStyle: React.CSSProperties = {
  height: "9px",
  background: "#E3DDCF",
  borderRadius: "20px",
  overflow: "hidden",
  marginTop: "14px",
};

const primaryButtonStyle: React.CSSProperties = {
  padding: "11px 17px",
  border: "none",
  borderRadius: "10px",
  background: "#71845E",
  color: "#FFFFFF",
  fontSize: "13px",
  fontWeight: 600,
  cursor: "pointer",
};

const textButtonStyle: React.CSSProperties = {
  marginTop: "16px",
  padding: 0,
  border: "none",
  background: "transparent",
  color: "#71845E",
  fontSize: "12px",
  fontWeight: 700,
  cursor: "pointer",
};
