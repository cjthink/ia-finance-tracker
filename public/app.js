const form = document.querySelector("#transactionForm");
const stateBox = document.querySelector("#stateBox");
const refreshBtn = document.querySelector("#refreshBtn");
const submitBtn = document.querySelector("#submitBtn");
const monthFilter = document.querySelector("#monthFilter");
const budgetInput = document.querySelector("#budgetInput");
const transactionList = document.querySelector("#transactionList");

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP"
});

let lastFetchWasErrorDemo = false;

function setDefaultDates() {
  const today = new Date();
  const yyyyMm = today.toISOString().slice(0, 7);
  const yyyyMmDd = today.toISOString().slice(0, 10);
  monthFilter.value = yyyyMm;
  form.elements.date.value = yyyyMmDd;
}

function showState(message, type = "info") {
  stateBox.textContent = message;
  stateBox.className = `state ${type === "error" ? "error" : ""}`;
}

function hideState() {
  stateBox.className = "state hidden";
  stateBox.textContent = "";
}

function calculateSummary(transactions) {
  const summary = transactions.reduce(
    (acc, item) => {
      if (item.type === "Income") acc.income += item.amount;
      else acc.expenses += item.amount;
      return acc;
    },
    { income: 0, expenses: 0 }
  );

  summary.balance = summary.income - summary.expenses;
  return summary;
}

function renderDashboard(transactions) {
  const summary = calculateSummary(transactions);
  const budget = Number(budgetInput.value || 0);
  const remainingBudget = budget - summary.expenses;

  document.querySelector("#incomeTotal").textContent = peso.format(summary.income);
  document.querySelector("#expenseTotal").textContent = peso.format(summary.expenses);
  document.querySelector("#balanceTotal").textContent = peso.format(summary.balance);
  document.querySelector("#budgetStatus").textContent = budget > 0
    ? remainingBudget >= 0
      ? `${peso.format(remainingBudget)} left`
      : `${peso.format(Math.abs(remainingBudget))} over`
    : "No budget set";

  transactionList.innerHTML = transactions.length
    ? transactions.map((item) => `
        <div class="transaction-row">
          <div class="transaction-main">
            <strong>${item.name}</strong>
            <small>${item.category} • ${item.paymentMethod} • ${item.date || "No date"}</small>
          </div>
          <span class="${item.type === "Income" ? "amount-income" : "amount-expense"}">
            ${item.type === "Income" ? "+" : "-"}${peso.format(item.amount)}
          </span>
        </div>
      `).join("")
    : `<p>No transactions found for this month. Add one using the form.</p>`;
}

async function loadTransactions(forceError = false) {
  try {
    lastFetchWasErrorDemo = forceError;
    showState("Loading transactions from Notion...");
    refreshBtn.disabled = true;

    const params = new URLSearchParams({ month: monthFilter.value });
    if (forceError) params.set("forceError", "true");

    const response = await fetch(`/api/transactions?${params.toString()}`);
    const data = await response.json();

    if (!response.ok) {
      throw { ...data, status: response.status };
    }

    renderDashboard(data.transactions || []);

    if (!data.transactions?.length) {
      showState("Empty state: No transactions were found for this selected month.");
    } else {
      hideState();
    }
  } catch (error) {
    showState(error.message || "Something went wrong. Please try again.", "error");

    if (error.status === 429 && error.refreshAfter) {
      let seconds = Number(error.refreshAfter);
      refreshBtn.disabled = true;
      const timer = setInterval(() => {
        refreshBtn.textContent = `Refreshing in ${seconds}s`;
        seconds -= 1;
        if (seconds < 0) {
          clearInterval(timer);
          refreshBtn.textContent = "Refresh";
          refreshBtn.disabled = false;
        }
      }, 1000);
    }
  } finally {
    refreshBtn.disabled = false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    submitBtn.disabled = true;
    submitBtn.textContent = "Saving...";
    showState("Saving transaction to Notion...");

    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    const response = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) throw { ...data, status: response.status };

    form.reset();
    setDefaultDates();
    showState("Transaction saved to Notion. Dashboard refreshed.");
    await loadTransactions(false);
  } catch (error) {
    showState(error.message || "Unable to save transaction.", "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Save to Notion";
  }
});

refreshBtn.addEventListener("click", () => loadTransactions(lastFetchWasErrorDemo));
monthFilter.addEventListener("change", () => loadTransactions(false));
budgetInput.addEventListener("input", () => loadTransactions(false));

setDefaultDates();
loadTransactions(false);
