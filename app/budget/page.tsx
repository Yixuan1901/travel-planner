
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Trip = {
  id: string;
  name: string;
  destination: string | null;
  start_date: string;
  end_date: string;
};

type TripBudget = {
  id: string;
  trip_id: string;
  user_id: string;
  total_budget: number;
  currency: string;
  notes: string | null;
};

type Expense = {
  id: string;
  trip_id: string;
  user_id: string;
  expense_name: string;
  category: string;
  amount: number;
  currency: string;
  expense_date: string;
  notes: string | null;
  created_at: string;
};

type ExpenseForm = {
  expense_name: string;
  category: string;
  amount: string;
  currency: string;
  expense_date: string;
  notes: string;
};

const currencies = [
  { value: "MYR", label: "MYR – Malaysian Ringgit" },
  { value: "JPY", label: "JPY – Japanese Yen" },
];

const categories = [
  { value: "flight", label: "✈️ Flight" },
  { value: "hotel", label: "🏨 Hotel" },
  { value: "food", label: "🍜 Food" },
  { value: "transport", label: "🚆 Transport" },
  { value: "shopping", label: "🛍️ Shopping" },
  { value: "activities", label: "🎡 Activities" },
  { value: "other", label: "📌 Other" },
];

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const validCurrency = (currency: string | null | undefined) =>
  currency === "MYR" || currency === "JPY" ? currency : "JPY";

const emptyExpenseForm: ExpenseForm = {
  expense_name: "",
  category: "other",
  amount: "",
  currency: "JPY",
  expense_date: today(),
  notes: "",
};

export default function BudgetPage() {
  const supabase = useMemo(() => createClient(), []);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [budget, setBudget] = useState<TripBudget | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState("");
  const [budgetCurrency, setBudgetCurrency] = useState("JPY");
  const [budgetNotes, setBudgetNotes] = useState("");

  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expenseForm, setExpenseForm] =
    useState<ExpenseForm>(emptyExpenseForm);

  const [filterCategory, setFilterCategory] = useState("all");

  // Editable exchange rate: MYR for every 1 JPY
  const [jpyToMyrRate, setJpyToMyrRate] = useState("0.03");

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      setError("Please log in to view the Budget Tracker.");
      setLoading(false);
      return;
    }

    const userId = userData.user.id;
    setCurrentUserId(userId);

    const { data: tripData, error: tripError } = await supabase
      .from("trips")
      .select("id, name, destination, start_date, end_date")
      .order("start_date", { ascending: true });

    if (tripError) {
      setError(tripError.message);
      setLoading(false);
      return;
    }

    const loadedTrips = tripData ?? [];
    setTrips(loadedTrips);

    if (loadedTrips.length > 0) {
      setSelectedTripId((current) => {
        if (current && loadedTrips.some((trip) => trip.id === current)) {
          return current;
        }

        const japanTrip = loadedTrips.find(
          (trip) => trip.name === "Japan 2027"
        );

        return japanTrip?.id ?? loadedTrips[0].id;
      });
    } else {
      setSelectedTripId("");
      setLoading(false);
    }
  }, [supabase]);

  const loadBudgetData = useCallback(async () => {
    if (!selectedTripId || !currentUserId) return;

    setLoading(true);
    setError("");
    setSuccess("");

    const [budgetResult, expenseResult] = await Promise.all([
      supabase
        .from("trip_budgets")
        .select("*")
        .eq("trip_id", selectedTripId)
        .eq("user_id", currentUserId)
        .maybeSingle(),

      supabase
        .from("trip_expenses")
        .select("*")
        .eq("trip_id", selectedTripId)
        .eq("user_id", currentUserId)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    if (budgetResult.error) {
      setError(budgetResult.error.message);
      setLoading(false);
      return;
    }

    if (expenseResult.error) {
      setError(expenseResult.error.message);
      setLoading(false);
      return;
    }

    const loadedBudget = budgetResult.data as TripBudget | null;
    setBudget(loadedBudget);
    setExpenses((expenseResult.data ?? []) as Expense[]);

    if (loadedBudget) {
      setBudgetAmount(String(loadedBudget.total_budget));
      setBudgetCurrency(validCurrency(loadedBudget.currency));
      setBudgetNotes(loadedBudget.notes || "");
    } else {
      setBudgetAmount("");
      setBudgetCurrency("JPY");
      setBudgetNotes("");
    }

    setLoading(false);
  }, [selectedTripId, currentUserId, supabase]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  useEffect(() => {
    if (selectedTripId && currentUserId) {
      loadBudgetData();
    }
  }, [selectedTripId, currentUserId, loadBudgetData]);

  function formatMoney(amount: number, currency: string) {
    return `${currency} ${Number(amount).toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function getCategoryLabel(category: string) {
    return (
      categories.find((item) => item.value === category)?.label ??
      "📌 Other"
    );
  }

  async function saveBudget() {
    if (!selectedTripId || !currentUserId) return;

    const amount = Number(budgetAmount);
    const currency = validCurrency(budgetCurrency);

    if (
      budgetAmount.trim() === "" ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      setError("Please enter a valid budget amount.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const { error: saveError } = await supabase
      .from("trip_budgets")
      .upsert(
        {
          trip_id: selectedTripId,
          user_id: currentUserId,
          total_budget: amount,
          currency,
          notes: budgetNotes.trim() || null,
        },
        { onConflict: "trip_id,user_id" }
      );

    if (saveError) {
      setError(saveError.message);
      setSaving(false);
      return;
    }

    setShowBudgetForm(false);
    setSuccess("Your trip budget has been saved successfully.");
    await loadBudgetData();
    setSaving(false);
  }

  function openAddExpense() {
    setEditingExpenseId(null);
    setExpenseForm({
      ...emptyExpenseForm,
      currency: budget?.currency
        ? validCurrency(budget.currency)
        : "JPY",
      expense_date: today(),
    });
    setShowExpenseForm(true);
    setError("");
    setSuccess("");
  }

  function openEditExpense(expense: Expense) {
    setEditingExpenseId(expense.id);
    setExpenseForm({
      expense_name: expense.expense_name,
      category: expense.category,
      amount: String(expense.amount),
      currency: validCurrency(expense.currency),
      expense_date: expense.expense_date,
      notes: expense.notes || "",
    });
    setShowExpenseForm(true);
    setError("");
    setSuccess("");
  }

  function closeExpenseForm() {
    setShowExpenseForm(false);
    setEditingExpenseId(null);
    setExpenseForm(emptyExpenseForm);
  }

  async function saveExpense() {
    if (!selectedTripId || !currentUserId) return;

    const amount = Number(expenseForm.amount);
    const currency = validCurrency(expenseForm.currency);

    if (!expenseForm.expense_name.trim()) {
      setError("Please enter an expense name.");
      return;
    }

    if (
      expenseForm.amount.trim() === "" ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError("Expense amount must be greater than zero.");
      return;
    }

    if (!expenseForm.expense_date) {
      setError("Please select an expense date.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const expenseData = {
      trip_id: selectedTripId,
      user_id: currentUserId,
      expense_name: expenseForm.expense_name.trim(),
      category: expenseForm.category,
      amount,
      currency,
      expense_date: expenseForm.expense_date,
      notes: expenseForm.notes.trim() || null,
    };

    let saveError;

    if (editingExpenseId) {
      const result = await supabase
        .from("trip_expenses")
        .update(expenseData)
        .eq("id", editingExpenseId);

      saveError = result.error;
    } else {
      const result = await supabase
        .from("trip_expenses")
        .insert(expenseData);

      saveError = result.error;
    }

    if (saveError) {
      setError(saveError.message);
      setSaving(false);
      return;
    }

    closeExpenseForm();
    setSuccess(
      editingExpenseId
        ? "Expense updated successfully."
        : "Expense added successfully."
    );

    await loadBudgetData();
    setSaving(false);
  }

  async function deleteExpense(expense: Expense) {
    const confirmed = window.confirm(
      `Delete "${expense.expense_name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("trip_expenses")
      .delete()
      .eq("id", expense.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setSuccess("Expense deleted successfully.");
    await loadBudgetData();
  }

  const selectedTrip = trips.find(
    (trip) => trip.id === selectedTripId
  );

  const expensesByCurrency = useMemo(() => {
    const totals: Record<string, number> = {};

    expenses.forEach((expense) => {
      const currency = validCurrency(expense.currency);
      totals[currency] = (totals[currency] || 0) + Number(expense.amount);
    });

    return Object.entries(totals).sort(([a], [b]) => a.localeCompare(b));
  }, [expenses]);

  const myrExpenses =
    expensesByCurrency.find(([currency]) => currency === "MYR")?.[1] ?? 0;

  const jpyExpenses =
    expensesByCurrency.find(([currency]) => currency === "JPY")?.[1] ?? 0;

  const exchangeRate = Number(jpyToMyrRate);

  const validExchangeRate =
    Number.isFinite(exchangeRate) && exchangeRate > 0;

  const combinedTotalMYR =
    myrExpenses + (validExchangeRate ? jpyExpenses * exchangeRate : 0);

  const matchingCurrencySpent = expenses
    .filter(
      (expense) =>
        validCurrency(expense.currency) ===
        (budget?.currency || "JPY")
    )
    .reduce((total, expense) => total + Number(expense.amount), 0);

  const totalBudget = Number(budget?.total_budget ?? 0);
  const remainingBudget = totalBudget - matchingCurrencySpent;

  const budgetUsage =
    totalBudget > 0
      ? Math.min((matchingCurrencySpent / totalBudget) * 100, 100)
      : 0;

  const filteredExpenses =
    filterCategory === "all"
      ? expenses
      : expenses.filter(
          (expense) => expense.category === filterCategory
        );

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
    borderRadius: "15px",
    padding: "19px",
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
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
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
          Budget Tracker
        </h1>

        <p style={{ color: "#85877B", marginTop: 0 }}>
          Track your own budget and expenses for each family trip.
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
              padding: "13px",
              borderRadius: "10px",
              marginBottom: "15px",
            }}
          >
            {error}
          </div>
        )}

        {success && (
          <div
            style={{
              background: "#EAF1E4",
              color: "#536448",
              padding: "13px",
              borderRadius: "10px",
              marginBottom: "15px",
            }}
          >
            {success}
          </div>
        )}

        <section style={{ ...cardStyle, marginBottom: "20px" }}>
          <label style={labelStyle}>SELECT TRIP</label>
          <select
            value={selectedTripId}
            onChange={(e) => {
              setSelectedTripId(e.target.value);
              setShowBudgetForm(false);
              closeExpenseForm();
              setFilterCategory("all");
            }}
            style={{ ...inputStyle, maxWidth: "450px" }}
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
              {" · "}
              {formatDate(selectedTrip.start_date)} –{" "}
              {formatDate(selectedTrip.end_date)}
            </p>
          )}
        </section>

        {loading ? (
          <p>Loading your budget...</p>
        ) : trips.length === 0 ? (
          <section style={cardStyle}>
            No trips available yet.
          </section>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "15px",
              }}
            >
              <h2 style={{ fontSize: "21px", margin: 0 }}>
                {selectedTrip?.name} - My Budget
              </h2>

              <button
                style={{
                  ...buttonStyle,
                  background: "#71845E",
                  color: "#FFFFFF",
                  border: "none",
                }}
                onClick={() => {
                  setShowBudgetForm(!showBudgetForm);
                  setError("");
                }}
              >
                {showBudgetForm
                  ? "Close Budget Form"
                  : budget
                    ? "Edit My Budget"
                    : "+ Set My Budget"}
              </button>
            </div>

            {showBudgetForm && (
              <section
                style={{
                  ...cardStyle,
                  marginBottom: "18px",
                  background: "#F1F3E9",
                }}
              >
                <h3 style={{ marginTop: 0, fontSize: "17px" }}>
                  {budget ? "Edit My Budget" : "Set My Budget"}
                </h3>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "minmax(0, 2fr) minmax(100px, 1fr)",
                    gap: "12px",
                  }}
                >
                  <div>
                    <label style={labelStyle}>Total Budget</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      style={inputStyle}
                      value={budgetAmount}
                      onChange={(e) => setBudgetAmount(e.target.value)}
                      placeholder="e.g. 100000"
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Currency</label>
                    <select
                      style={inputStyle}
                      value={budgetCurrency}
                      onChange={(e) => setBudgetCurrency(e.target.value)}
                    >
                      {currencies.map((currency) => (
                        <option key={currency.value} value={currency.value}>
                          {currency.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ marginTop: "13px" }}>
                  <label style={labelStyle}>Notes</label>
                  <textarea
                    style={{
                      ...inputStyle,
                      minHeight: "70px",
                      resize: "vertical",
                    }}
                    value={budgetNotes}
                    onChange={(e) => setBudgetNotes(e.target.value)}
                    placeholder="Optional budget notes..."
                  />
                </div>

                <div style={{ display: "flex", gap: "9px", marginTop: "15px" }}>
                  <button
                    onClick={saveBudget}
                    disabled={saving}
                    style={{
                      ...buttonStyle,
                      background: "#71845E",
                      color: "#FFFFFF",
                      border: "none",
                      opacity: saving ? 0.6 : 1,
                    }}
                  >
                    {saving ? "Saving..." : "Save My Budget"}
                  </button>

                  <button
                    onClick={() => setShowBudgetForm(false)}
                    disabled={saving}
                    style={buttonStyle}
                  >
                    Cancel
                  </button>
                </div>
              </section>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(190px, 1fr))",
                gap: "13px",
                marginBottom: "18px",
              }}
            >
              <div style={cardStyle}>
                <p style={{ color: "#85877B", fontSize: "12px", margin: 0 }}>
                  MY TOTAL BUDGET
                </p>
                <h2
                  style={{
                    fontSize: "23px",
                    margin: "9px 0 0",
                    color: "#536448",
                  }}
                >
                  {budget
                    ? formatMoney(totalBudget, budget.currency)
                    : "Not set"}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#85877B", fontSize: "12px", margin: 0 }}>
                  TOTAL EXPENSES
                </p>
                <h2
                  style={{
                    fontSize: "23px",
                    margin: "9px 0 0",
                    color: "#536448",
                  }}
                >
                  {expenses.length}
                </h2>
                <p
                  style={{
                    fontSize: "11px",
                    color: "#85877B",
                    marginBottom: 0,
                  }}
                >
                  My recorded expenses
                </p>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#85877B", fontSize: "12px", margin: 0 }}>
                  MY SPENDING
                </p>
                <h2
                  style={{
                    fontSize: "23px",
                    margin: "9px 0 0",
                    color: "#A36B28",
                  }}
                >
                  {budget
                    ? formatMoney(matchingCurrencySpent, budget.currency)
                    : expensesByCurrency.length > 0
                      ? "Multiple currencies"
                      : "—"}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#85877B", fontSize: "12px", margin: 0 }}>
                  MY REMAINING BUDGET
                </p>
                <h2
                  style={{
                    fontSize: "23px",
                    margin: "9px 0 0",
                    color: budget && remainingBudget < 0
                      ? "#A34E42"
                      : "#536448",
                  }}
                >
                  {budget
                    ? formatMoney(remainingBudget, budget.currency)
                    : "—"}
                </h2>
              </div>
            </div>

            {budget && (
              <section
                style={{
                  ...cardStyle,
                  marginBottom: "20px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginBottom: "10px",
                  }}
                >
                  <strong style={{ fontSize: "14px" }}>
                    My Budget Usage
                  </strong>
                  <strong style={{ color: "#71845E", fontSize: "14px" }}>
                    {totalBudget > 0
                      ? `${(
                          (matchingCurrencySpent / totalBudget) *
                          100
                        ).toFixed(1)}%`
                      : "0%"}
                  </strong>
                </div>

                <div
                  style={{
                    height: "12px",
                    background: "#EAECE3",
                    borderRadius: "20px",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${budgetUsage}%`,
                      height: "100%",
                      background:
                        matchingCurrencySpent > totalBudget
                          ? "#C87968"
                          : "#91A27D",
                      borderRadius: "20px",
                    }}
                  />
                </div>

                {budget.notes && (
                  <p
                    style={{
                      fontSize: "12px",
                      color: "#85877B",
                      marginBottom: 0,
                    }}
                  >
                    📝 {budget.notes}
                  </p>
                )}

                <p
                  style={{
                    fontSize: "11px",
                    color: "#9A9A83",
                    marginBottom: 0,
                  }}
                >
                  Only expenses in {budget.currency} are included in this
                  budget calculation. Other currencies are shown separately.
                </p>
              </section>
            )}

            {expensesByCurrency.length > 0 && (
              <section
                style={{
                  ...cardStyle,
                  marginBottom: "20px",
                }}
              >
                <h3 style={{ fontSize: "16px", marginTop: 0 }}>
                  My Expenses by Currency
                </h3>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "12px 25px",
                    marginBottom: "20px",
                  }}
                >
                  {expensesByCurrency.map(([currency, amount]) => (
                    <div key={currency}>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#85877B",
                        }}
                      >
                        {currency}
                      </div>
                      <strong style={{ fontSize: "18px" }}>
                        {formatMoney(amount, currency)}
                      </strong>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    background: "#F1F3E9",
                    borderRadius: "12px",
                    padding: "16px",
                  }}
                >
                  <label style={labelStyle}>
                    JPY TO MYR EXCHANGE RATE
                  </label>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: "14px" }}>¥1 = RM</span>

                    <input
                      type="number"
                      min="0.0001"
                      step="0.0001"
                      value={jpyToMyrRate}
                      onChange={(e) => setJpyToMyrRate(e.target.value)}
                      style={{
                        ...inputStyle,
                        width: "120px",
                      }}
                    />
                  </div>

                  <p
                    style={{
                      fontSize: "11px",
                      color: "#85877B",
                      marginBottom: 0,
                    }}
                  >
                    This is a manually adjustable rate, not a live exchange
                    rate.
                  </p>

                  <div
                    style={{
                      borderTop: "1px solid #DDE2D2",
                      margin: "15px 0",
                    }}
                  />

                  <p
                    style={{
                      fontSize: "12px",
                      color: "#71845E",
                      margin: 0,
                      fontWeight: 600,
                    }}
                  >
                    COMBINED TOTAL (MYR)
                  </p>

                  <h2
                    style={{
                      fontSize: "27px",
                      color: "#536448",
                      margin: "8px 0 0",
                    }}
                  >
                    {validExchangeRate
                      ? `RM ${combinedTotalMYR.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`
                      : "Please enter a valid exchange rate"}
                  </h2>

                  <p
                    style={{
                      fontSize: "11px",
                      color: "#85877B",
                      marginBottom: 0,
                    }}
                  >
                    MYR expenses + (JPY expenses × exchange rate)
                  </p>
                </div>
              </section>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                margin: "25px 0 15px",
              }}
            >
              <h2 style={{ fontSize: "21px", margin: 0 }}>
                My Expense History
              </h2>

              <button
                onClick={openAddExpense}
                style={{
                  ...buttonStyle,
                  background: "#71845E",
                  color: "#FFFFFF",
                  border: "none",
                }}
              >
                + Add Expense
              </button>
            </div>

            {showExpenseForm && (
              <section
                style={{
                  ...cardStyle,
                  marginBottom: "18px",
                  background: "#F1F3E9",
                }}
              >
                <h3 style={{ fontSize: "17px", marginTop: 0 }}>
                  {editingExpenseId ? "Edit Expense" : "Add New Expense"}
                </h3>

                <div style={{ display: "grid", gap: "13px" }}>
                  <div>
                    <label style={labelStyle}>Expense Name *</label>
                    <input
                      style={inputStyle}
                      value={expenseForm.expense_name}
                      onChange={(e) =>
                        setExpenseForm({
                          ...expenseForm,
                          expense_name: e.target.value,
                        })
                      }
                      placeholder="e.g. Universal Studios Tickets"
                    />
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(150px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <label style={labelStyle}>Category</label>
                      <select
                        style={inputStyle}
                        value={expenseForm.category}
                        onChange={(e) =>
                          setExpenseForm({
                            ...expenseForm,
                            category: e.target.value,
                          })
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

                    <div>
                      <label style={labelStyle}>Amount *</label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        style={inputStyle}
                        value={expenseForm.amount}
                        onChange={(e) =>
                          setExpenseForm({
                            ...expenseForm,
                            amount: e.target.value,
                          })
                        }
                        placeholder="e.g. 1500"
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Currency</label>
                      <select
                        style={inputStyle}
                        value={expenseForm.currency}
                        onChange={(e) =>
                          setExpenseForm({
                            ...expenseForm,
                            currency: e.target.value,
                          })
                        }
                      >
                        {currencies.map((currency) => (
                          <option key={currency.value} value={currency.value}>
                            {currency.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={labelStyle}>Expense Date</label>
                      <input
                        type="date"
                        style={inputStyle}
                        value={expenseForm.expense_date}
                        onChange={(e) =>
                          setExpenseForm({
                            ...expenseForm,
                            expense_date: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>Notes</label>
                    <textarea
                      style={{
                        ...inputStyle,
                        minHeight: "70px",
                        resize: "vertical",
                      }}
                      value={expenseForm.notes}
                      onChange={(e) =>
                        setExpenseForm({
                          ...expenseForm,
                          notes: e.target.value,
                        })
                      }
                      placeholder="Optional notes..."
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
                    onClick={saveExpense}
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
                      : editingExpenseId
                        ? "Save Changes"
                        : "Add Expense"}
                  </button>

                  <button
                    onClick={closeExpenseForm}
                    disabled={saving}
                    style={buttonStyle}
                  >
                    Cancel
                  </button>
                </div>
              </section>
            )}

            <section style={cardStyle}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginBottom: "15px",
                }}
              >
                <strong style={{ fontSize: "15px" }}>
                  {filteredExpenses.length} expense
                  {filteredExpenses.length === 1 ? "" : "s"}
                </strong>

                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  style={{
                    ...inputStyle,
                    width: "auto",
                    minWidth: "150px",
                  }}
                >
                  <option value="all">All Categories</option>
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

              {filteredExpenses.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: "35px 15px",
                    color: "#9A9A83",
                  }}
                >
                  <div style={{ fontSize: "32px", marginBottom: "10px" }}>
                    🧾
                  </div>
                  No personal expenses recorded yet.
                </div>
              ) : (
                <div>
                  {filteredExpenses.map((expense) => (
                    <div
                      key={expense.id}
                      style={{
                        padding: "15px 0",
                        borderBottom: "1px solid #F0EFE8",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: "12px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: "180px" }}>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#85877B",
                            marginBottom: "5px",
                          }}
                        >
                          {getCategoryLabel(expense.category)}
                          {" · "}
                          {formatDate(expense.expense_date)}
                        </div>

                        <strong style={{ fontSize: "15px" }}>
                          {expense.expense_name}
                        </strong>

                        {expense.notes && (
                          <p
                            style={{
                              color: "#85877B",
                              fontSize: "12px",
                              margin: "5px 0 0",
                            }}
                          >
                            {expense.notes}
                          </p>
                        )}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong
                          style={{
                            color: "#536448",
                            fontSize: "16px",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {formatMoney(
                            Number(expense.amount),
                            validCurrency(expense.currency)
                          )}
                        </strong>

                        <button
                          style={buttonStyle}
                          onClick={() => openEditExpense(expense)}
                        >
                          Edit
                        </button>

                        <button
                          style={{
                            ...buttonStyle,
                            color: "#A34E42",
                            borderColor: "#EAD5D0",
                          }}
                          onClick={() => deleteExpense(expense)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <p
              style={{
                textAlign: "center",
                fontSize: "12px",
                color: "#9A9A83",
                marginTop: "18px",
              }}
            >
              Your budget and expenses are private to your account. Only you
              can manage your own records.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
