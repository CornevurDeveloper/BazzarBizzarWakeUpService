import express from "express";
import cron from "node-cron";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8000;
const SECRET_TOKEN = process.env.SECRET_TOKEN;

if (!SECRET_TOKEN) {
  console.warn("⚠️ WARNING: SECRET_TOKEN is not defined. Tasks may fail authorization.");
}

app.use(express.json());

// -----------------------------------------------------------------------------
// 1. Endpoints
// -----------------------------------------------------------------------------

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.head("/health", (req, res) => {
  res.status(200).end();
});

app.get("/btc-price", (req, res) => {
  const btcPrice = Math.floor(Math.random() * (100000 - 1000 + 1)) + 1000;
  res.json({ btcPrice });
});

app.get("/", (req, res) => {
  res.send("Bizzar Cron Wake-Up Service (Node.js)");
});

// -----------------------------------------------------------------------------
// 2. Helpers
// -----------------------------------------------------------------------------

async function runTask(serviceName: string, baseUrl: string, taskEndpoint: string) {
  const url = `${baseUrl}${taskEndpoint}`;
  console.log(`[TASK] 🚀 ${serviceName}${taskEndpoint}`);

  if (!SECRET_TOKEN) {
    console.error(`❌ [TASK] Cannot run ${serviceName} job: SECRET_TOKEN is missing.`);
    return;
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SECRET_TOKEN}`,
        "Content-Type": "application/json"
      }
    });

    if (response.ok) {
      console.log(`✅ [TASK] ${serviceName}${taskEndpoint} ok`);
    } else if (response.status === 409) {
      console.warn(`⚠️ [TASK] ${serviceName}${taskEndpoint} busy (409)`);
    } else if (response.status === 403 || response.status === 401) {
      console.error(`❌ [TASK] ${serviceName}${taskEndpoint} auth failed (${response.status})`);
    } else {
      console.error(`❌ [TASK] ${serviceName}${taskEndpoint}: ${response.status}`);
    }
  } catch (error) {
    if (error instanceof Error) {
      console.error(`❌ [TASK] ${serviceName}${taskEndpoint}: ${error.message}`);
    } else {
      console.error(`❌ [TASK] ${serviceName}${taskEndpoint}: Unknown error`);
    }
  }
}

// -----------------------------------------------------------------------------
// 3. Cron Jobs — Group 2: BIZZAR (4h / 8h)
//
//    Вложение:
//      00:00, 08:00, 16:00  →  8h  (заменяет 4h)
//      04:00, 12:00, 20:00  →  4h
// -----------------------------------------------------------------------------

const BIZZAR_URL = process.env.BIZZAR_KLINE_FETCHER_URL;

if (BIZZAR_URL) {
  console.log(`✅ BIZZAR_URL loaded: ${BIZZAR_URL}`);

  // 4h: 04:00, 12:00, 20:00
  cron.schedule("0 4,12,20 * * *", async () => {
    await runTask("BIZZAR", BIZZAR_URL, "/api/jobs/run/4h");
  }, { timezone: "UTC" });
  console.log("⏰ BIZZAR 4h scheduled (04:00, 12:00, 20:00 UTC)");

  // 8h: 00:00, 08:00, 16:00
  cron.schedule("0 0,8,16 * * *", async () => {
    await runTask("BIZZAR", BIZZAR_URL, "/api/jobs/run/8h");
  }, { timezone: "UTC" });
  console.log("⏰ BIZZAR 8h scheduled (00:00, 08:00, 16:00 UTC)");

} else {
  console.warn("⚠️ BIZZAR_KLINE_FETCHER_URL not set. BIZZAR cron jobs skipped.");
}

// -----------------------------------------------------------------------------
// 4. Cron Jobs — Group 1: BAZZAR (1h / 12h / 1d)
//
//    Вложение:
//      00:00  →  1d   (заменяет 1h)
//      12:00  →  12h  (заменяет 1h)
//      else   →  1h
// -----------------------------------------------------------------------------

const BAZZAR_URL = process.env.BAZZAR_KLINE_FETCHER_URL;

if (BAZZAR_URL) {
  console.log(`✅ BAZZAR_URL loaded: ${BAZZAR_URL}`);

  // 1h: every hour EXCEPT 00:00 (→ 1d) and 12:00 (→ 12h)
  cron.schedule("0 1,2,3,4,5,6,7,8,9,10,11,13,14,15,16,17,18,19,20,21,22,23 * * *", async () => {
    await runTask("BAZZAR", BAZZAR_URL, "/api/jobs/run/1h");
  }, { timezone: "UTC" });
  console.log("⏰ BAZZAR 1h scheduled (every hour except 00:00 and 12:00 UTC)");

  // 12h: only 12:00
  cron.schedule("0 12 * * *", async () => {
    await runTask("BAZZAR", BAZZAR_URL, "/api/jobs/run/12h");
  }, { timezone: "UTC" });
  console.log("⏰ BAZZAR 12h scheduled (12:00 UTC only)");

  // 1d: only 00:00
  cron.schedule("0 0 * * *", async () => {
    await runTask("BAZZAR", BAZZAR_URL, "/api/jobs/run/1d");
  }, { timezone: "UTC" });
  console.log("⏰ BAZZAR 1d scheduled (00:00 UTC only)");

} else {
  console.warn("⚠️ BAZZAR_KLINE_FETCHER_URL not set. BAZZAR cron jobs skipped.");
}

// -----------------------------------------------------------------------------
// 5. Start Server
// -----------------------------------------------------------------------------

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(SECRET_TOKEN ? "🔑 SECRET_TOKEN is set." : "⚠️ SECRET_TOKEN is NOT set!");
});
