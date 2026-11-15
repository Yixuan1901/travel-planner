
"use client";

import { useEffect, useState } from "react";

const tripDate = new Date("2027-03-06T00:00:00+08:00");

export default function Home() {
  const [daysLeft, setDaysLeft] = useState<number | null>(null);

  useEffect(() => {
    const today = new Date();
    const todayStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );
    const target = new Date(2027, 2, 6);
    setDaysLeft(
      Math.max(0, Math.ceil(
        (target.getTime() - todayStart.getTime()) / 86400000
      ))
    );
  }, []);

  const quickLinks = [
    { icon: "🗓️", title: "My Itinerary", subtitle: "Daily travel plans" },
    { icon: "💰", title: "Budget Tracker", subtitle: "Manage expenses" },
    { icon: "🧳", title: "Packing List", subtitle: "Don't forget anything" },
    { icon: "📍", title: "Travel Map", subtitle: "Places to explore" },
    { icon: "🔖", title: "Research & Wishlist", subtitle: "Saved places and ideas" },
    { icon: "👨‍👩‍👧‍👦", title: "Family Members", subtitle: "Our travel team" },
  ];

  return (
    <main style={{
      minHeight: "100vh",
      background: "#FFFDF6",
      color: "#49483F",
      padding: "28px",
    }}>
      <div style={{
        maxWidth: "1400px",
        margin: "0 auto",
        display: "grid",
        gridTemplateColumns: "220px minmax(0, 1fr)",
        gap: "28px",
      }}>

        {/* Sidebar */}
        <aside style={{
          background: "#F5F1E6",
          borderRadius: "24px",
          padding: "24px 16px",
          minHeight: "calc(100vh - 56px)",
        }}>
          <div style={{ fontSize: "28px", marginBottom: "8px" }}>✈️</div>
          <div style={{
            fontSize: "19px",
            fontWeight: 800,
            color: "#64764F",
            lineHeight: 1.3,
          }}>
            My Little<br />Travel World
          </div>
          <p style={{ fontSize: "11px", color: "#999487", marginTop: "8px" }}>
            OUR FAMILY TRAVEL HUB
          </p>

          <div style={{
            height: "1px",
            background: "#E3DDCF",
            margin: "24px 0",
          }} />

          <p style={{ fontSize: "11px", color: "#999487", fontWeight: 800 }}>
            MAIN MENU
          </p>

          {[
            ["🏡", "Home"],
            ["✈️", "My Trips"],
            ["🗺️", "Travel Map"],
            ["💰", "Budget"],
            ["🧳", "Packing List"],
            ["🔖", "Research"],
            ["👨‍👩‍👧‍👦", "Family"],
            ["📚", "Travel Archive"],
          ].map(([icon, label], index) => (
            <div key={label} style={{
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
            }}>
              <span>{icon}</span>
              {label}
            </div>
          ))}

          <div style={{
            marginTop: "45px",
            padding: "14px",
            borderRadius: "16px",
            background: "#FFFDF6",
            textAlign: "center",
          }}>
            <div style={{ fontSize: "25px" }}>🌿</div>
            <p style={{
              fontSize: "12px",
              fontWeight: 700,
              color: "#64764F",
              margin: "8px 0 4px",
            }}>
              Collect moments,
              <br />not things.
            </p>
            <p style={{ fontSize: "10px", color: "#999487", margin: 0 }}>
              Every journey is a little story.
            </p>
          </div>
        </aside>

        {/* Main Dashboard */}
        <section style={{ minWidth: 0 }}>

          {/* Header */}
          <header style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "28px",
          }}>
            <div>
              <p style={{
                color: "#999487",
                fontSize: "12px",
                margin: "0 0 5px",
              }}>
                YOUR FAMILY'S LITTLE ADVENTURES
              </p>
              <h1 style={{
                fontSize: "28px",
                color: "#64764F",
                margin: 0,
                fontWeight: 800,
              }}>
                Welcome to our travel world! 🌷
              </h1>
              <p style={{ color: "#999487", fontSize: "13px" }}>
                Every journey starts with a little plan.
              </p>
            </div>
            <div style={{
              background: "#F5F1E6",
              padding: "10px 16px",
              borderRadius: "30px",
              fontSize: "12px",
              color: "#64764F",
              fontWeight: 700,
            }}>
              👨‍👩‍👧‍👦 Our Family Hub
            </div>
          </header>

          {/* Welcome Banner */}
          <div style={{
            background: "linear-gradient(120deg, #E9EEDC, #F8EED4)",
            borderRadius: "24px",
            padding: "28px",
            marginBottom: "24px",
            position: "relative",
            overflow: "hidden",
          }}>
            <div style={{ fontSize: "12px", color: "#64764F", fontWeight: 800 }}>
              ✨ NEXT ADVENTURE
            </div>
            <h2 style={{
              fontSize: "27px",
              color: "#536747",
              margin: "10px 0 5px",
            }}>
              Japan 2027 🇯🇵
            </h2>
            <p style={{ fontSize: "13px", color: "#777366" }}>
              Osaka · Kyoto · Nara
            </p>
            <div style={{
              display: "flex",
              gap: "22px",
              flexWrap: "wrap",
              marginTop: "22px",
            }}>
              <div>
                <div style={{ fontSize: "11px", color: "#88836F" }}>TRAVEL DATES</div>
                <strong style={{ fontSize: "14px" }}>6 – 11 March 2027</strong>
              </div>
              <div>
                <div style={{ fontSize: "11px", color: "#88836F" }}>TRAVELLERS</div>
                <strong style={{ fontSize: "14px" }}>5 People</strong>
              </div>
              <div>
                <div style={{ fontSize: "11px", color: "#88836F" }}>COUNTDOWN</div>
                <strong style={{ fontSize: "14px" }}>
                  {daysLeft === null ? "..." : `${daysLeft} days to go!`}
                </strong>
              </div>
            </div>
            <div style={{
              position: "absolute",
              right: "30px",
              top: "20px",
              fontSize: "65px",
            }}>
              🗾
            </div>
          </div>

          {/* Overview Cards */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "14px",
            marginBottom: "28px",
          }}>
            {[
              ["✈️", "1", "Upcoming Trip"],
              ["📍", "3", "Destinations"],
              ["👨‍👩‍👧‍👦", "5", "Travellers"],
              ["🧳", "0%", "Packing Progress"],
            ].map(([icon, number, label]) => (
              <div key={label} style={{
                background: "#FFFFFF",
                border: "1px solid #EAE5D9",
                borderRadius: "18px",
                padding: "18px",
              }}>
                <div style={{ fontSize: "22px" }}>{icon}</div>
                <div style={{
                  fontSize: "25px",
                  fontWeight: 800,
                  color: "#64764F",
                  marginTop: "8px",
                }}>
                  {number}
                </div>
                <div style={{ fontSize: "12px", color: "#999487" }}>
                  {label}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Access */}
          <div style={{ marginBottom: "28px" }}>
            <h2 style={{ fontSize: "18px", color: "#64764F" }}>
              Quick Access 🌼
            </h2>
            <p style={{ fontSize: "12px", color: "#999487" }}>
              Everything we need for our next adventure.
            </p>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "14px",
            }}>
              {quickLinks.map((item) => (
                <div key={item.title} style={{
                  background: "#FFFFFF",
                  border: "1px solid #EAE5D9",
                  borderRadius: "18px",
                  padding: "18px",
                }}>
                  <div style={{ fontSize: "25px" }}>{item.icon}</div>
                  <div style={{
                    fontSize: "14px",
                    fontWeight: 800,
                    color: "#64764F",
                    marginTop: "10px",
                  }}>
                    {item.title}
                  </div>
                  <div style={{
                    fontSize: "11px",
                    color: "#999487",
                    marginTop: "4px",
                  }}>
                    {item.subtitle}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Preparation Progress */}
          <div style={{
            background: "#F5F1E6",
            borderRadius: "20px",
            padding: "22px",
            marginBottom: "24px",
          }}>
            <h2 style={{
              fontSize: "17px",
              color: "#64764F",
              margin: "0 0 6px",
            }}>
              Japan 2027 Preparation 🌱
            </h2>
            <p style={{
              fontSize: "12px",
              color: "#999487",
              marginTop: 0,
            }}>
              A little progress every day!
            </p>
            <div style={{
              height: "9px",
              background: "#E3DDCF",
              borderRadius: "20px",
              overflow: "hidden",
              marginTop: "16px",
            }}>
              <div style={{
                width: "0%",
                height: "100%",
                background: "#8B9B72",
              }} />
            </div>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "11px",
              color: "#999487",
              marginTop: "8px",
            }}>
              <span>Trip preparation</span>
              <strong>Getting started</strong>
            </div>
          </div>

          {/* Footer */}
          <footer style={{
            textAlign: "center",
            color: "#AAA493",
            fontSize: "11px",
            padding: "16px",
          }}>
            Made with ♡ for our little family adventures
          </footer>
        </section>
      </div>
    </main>
  );
}
