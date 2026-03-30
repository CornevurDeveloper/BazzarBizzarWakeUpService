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
  console.log(`\n[API CALL] 💰 [${new Date().toISOString()}] GET /btc-price`);
  console.log(`   💸 Generated random BTC Price: $${btcPrice}`);
  res.json({ btcPrice });
});

app.get("/", (req, res) => {
  res.send("Bizzar Cron Wake-Up Service (Node.js)");
});

app.get("/test/:service/:timeframe", async (req, res) => {
  const { service, timeframe } = req.params;
  const srv = service.toUpperCase();
  let baseUrl = "";
  if (srv === "BAZZAR") baseUrl = process.env.BAZZAR_KLINE_FETCHER_URL || "";
  else if (srv === "BIZZAR") baseUrl = process.env.BIZZAR_KLINE_FETCHER_URL || "";

  if (!baseUrl) {
    return res.status(400).send(`Base URL not found in .env for service: ${srv}`);
  }

  console.log(`\n--- MANUAL TRIGGER: ${srv} ${timeframe} ---`);
  // We run it asynchronously to not block the request, or we can await it. We await it here.
  await runTask(srv, baseUrl, `/api/jobs/run/${timeframe}`);
  res.send(`Triggered ${srv} for timeframe ${timeframe}. Check console logs for results.`);
});

// -----------------------------------------------------------------------------
// 2. Helpers
// -----------------------------------------------------------------------------

async function runTask(serviceName: string, baseUrl: string, taskEndpoint: string) {
  const url = `${baseUrl}${taskEndpoint}`;
  const startTime = Date.now();
  console.log(`\n[TASK START] 🚀 [${new Date().toISOString()}] ${serviceName} -> ${url}`);

  if (!SECRET_TOKEN) {
    console.error(`❌ [TASK ERROR] Cannot run ${serviceName} job: SECRET_TOKEN is missing.`);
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

    const duration = Date.now() - startTime;
    let responseBody = "";
    try {
      responseBody = await response.text();
    } catch (e) {
      responseBody = "[Could not read response body]";
    }

    if (response.ok) {
      console.log(`✅ [TASK SUCCESS] [${new Date().toISOString()}] ${serviceName}${taskEndpoint}`);
      console.log(`   ⏱️ Duration: ${duration}ms | Status: ${response.status} ${response.statusText}`);
      console.log(`   📄 Response: ${responseBody.slice(0, 500)}${responseBody.length > 500 ? '...' : ''}`);
    } else {
      console.error(`❌ [TASK FAILED] [${new Date().toISOString()}] ${serviceName}${taskEndpoint}`);
      console.error(`   ⏱️ Duration: ${duration}ms | Status: ${response.status} ${response.statusText}`);
      console.error(`   📄 Response: ${responseBody.slice(0, 500)}${responseBody.length > 500 ? '...' : ''}`);
    }
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`❌ [TASK NETWORK/FETCH ERROR] [${new Date().toISOString()}] ${serviceName}${taskEndpoint}`);
    console.error(`   ⏱️ Duration: ${duration}ms`);
    if (error instanceof Error) {
      console.error(`   💥 ${error.message}`);
    } else {
      console.error(`   💥 Unknown error:`, error);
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
// 5. Keep-Awake Ping (Randomly 10-15 min)
// -----------------------------------------------------------------------------

function startKeepAwake() {
  const baseUrl = process.env.BAZZAR_BIZZAR_WAKEUP_SERVICE;
  
  if (!baseUrl) {
    console.warn("⚠️ [KEEP-AWAKE] No base URL provided in env (BAZZAR_BIZZAR_WAKEUP_SERVICE). Keep-awake disabled.");
    return;
  }

  const url = `${baseUrl}/btc-price`;

  const minMinutes = 8;
  const maxMinutes = 10;

  const ping = async () => {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
          "Accept-Language": "en-US,en;q=0.9,ru;q=0.8",
          "Accept-Encoding": "gzip, deflate, br, zstd",
          "Connection": "keep-alive",
          "Upgrade-Insecure-Requests": "1",
          "Sec-Fetch-Dest": "document",
          "Sec-Fetch-Mode": "navigate",
          "Sec-Fetch-Site": "none",
          "Sec-Fetch-User": "?1",
          "Cache-Control": "max-age=0"
        }
      });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const data = await res.json();
      console.log(`🔌 [KEEP-AWAKE] Ping successful. BTC: $${data.btcPrice}`);
    } catch (err) {
      if (err instanceof Error) {
        console.error(`🔌 [KEEP-AWAKE] Failed to ping ${url}:`, err.message);
      }
    } finally {
      const nextDelayMs = Math.floor(Math.random() * (maxMinutes - minMinutes + 1) + minMinutes) * 60 * 1000;
      console.log(`🔌 [KEEP-AWAKE] Next ping in ${Math.round(nextDelayMs / 60000)} minutes.`);
      setTimeout(ping, nextDelayMs);
    }
  };

  console.log(`🔌 [KEEP-AWAKE] Initialized. First ping in 1 minute.`);
  setTimeout(ping, 60000);
}

startKeepAwake();

// -----------------------------------------------------------------------------
// 6. Start Server
// -----------------------------------------------------------------------------

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(SECRET_TOKEN ? "🔑 SECRET_TOKEN is set." : "⚠️ SECRET_TOKEN is NOT set!");
});
