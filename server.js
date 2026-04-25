import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_DATA_SOURCE_ID = process.env.NOTION_DATA_SOURCE_ID;
const NOTION_VERSION = process.env.NOTION_VERSION || "2026-03-11";

app.use(express.json());
app.use(express.static("public"));

function requireConfig() {
  if (!NOTION_TOKEN || !NOTION_DATA_SOURCE_ID) {
    const error = new Error("Missing Notion configuration. Check your .env file.");
    error.status = 500;
    throw error;
  }
}

async function notionRequest(path, options = {}) {
  requireConfig();

  const response = await fetch(`https://api.notion.com${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${NOTION_TOKEN}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || "Notion API request failed.");
    error.status = response.status;
    error.code = data.code;
    error.refreshAfter = response.headers.get("refresh-after");
    throw error;
  }

  return data;
}

function getPlainTitle(titleArray = []) {
  return titleArray.map((item) => item.plain_text || "").join("");
}

function getPlainRichText(richTextArray = []) {
  return richTextArray.map((item) => item.plain_text || "").join("");
}

function mapPageToTransaction(page) {
  const props = page.properties || {};

  return {
    id: page.id,
    name: getPlainTitle(props.Name?.title),
    type: props.Type?.select?.name || "Expense",
    amount: props.Amount?.number || 0,
    category: props.Category?.select?.name || "Uncategorized",
    date: props.Date?.date?.start || "",
    paymentMethod: props["Payment Method"]?.select?.name || "Not specified",
    notes: getPlainRichText(props.Notes?.rich_text),
    notionUrl: page.url
  };
}

function getMonthRange(monthString) {
  // monthString format: YYYY-MM
  if (!/^\d{4}-\d{2}$/.test(monthString || "")) return null;

  const [year, month] = monthString.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));

  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10)
  };
}

app.get("/api/transactions", async (req, res) => {
  try {
    if (req.query.forceError === "true") {
      return res.status(500).json({
        message: "Demo error state: This simulates a failed API request."
      });
    }

    const body = {
      page_size: 100,
      sorts: [{ property: "Date", direction: "descending" }]
    };

    const range = getMonthRange(req.query.month);
    if (range) {
      body.filter = {
        property: "Date",
        date: {
          on_or_after: range.start,
          before: range.end
        }
      };
    }

    const data = await notionRequest(`/v1/data_sources/${NOTION_DATA_SOURCE_ID}/query`, {
      method: "POST",
      body: JSON.stringify(body)
    });

    const transactions = (data.results || []).map(mapPageToTransaction);
    res.json({ transactions });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.status === 429
        ? "Notion rate limit reached. Please wait before refreshing."
        : error.message,
      code: error.code || "server_error",
      refreshAfter: error.refreshAfter || null
    });
  }
});

app.post("/api/transactions", async (req, res) => {
  try {
    const { name, type, amount, category, date, paymentMethod, notes } = req.body;

    if (!name || !type || !amount || !category || !date) {
      return res.status(400).json({
        message: "Please complete the required fields: name, type, amount, category, and date."
      });
    }

    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: "Amount must be a positive number." });
    }

    const data = await notionRequest("/v1/pages", {
      method: "POST",
      body: JSON.stringify({
        parent: {
          type: "data_source_id",
          data_source_id: NOTION_DATA_SOURCE_ID
        },
        properties: {
          Name: {
            title: [{ text: { content: name } }]
          },
          Type: {
            select: { name: type }
          },
          Amount: {
            number: numericAmount
          },
          Category: {
            select: { name: category }
          },
          Date: {
            date: { start: date }
          },
          "Payment Method": {
            select: { name: paymentMethod || "Cash" }
          },
          Notes: {
            rich_text: notes ? [{ text: { content: notes } }] : []
          }
        }
      })
    });

    res.status(201).json({ transaction: mapPageToTransaction(data) });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.status === 429
        ? "Notion rate limit reached. Please wait before submitting again."
        : error.message,
      code: error.code || "server_error",
      refreshAfter: error.refreshAfter || null
    });
  }
});

app.listen(PORT, () => {
  console.log(`Finance tracker running at http://localhost:${PORT}`);
});
