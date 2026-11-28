const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store"
};

const allowed = new Set([
  "/api/v3/time",
  "/api/v3/exchangeInfo",
  "/api/v3/ticker/24hr",
  "/api/v3/ticker/price",
  "/api/v3/klines",
  "/api/v3/depth",
  "/api/v3/trades",
  "/api/v3/aggTrades"
]);

export default async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: cors, body: "" };
  }

  const prefix = "/.netlify/functions/binance";
  let path = event.path || "/";
  if (path.startsWith(prefix)) path = path.slice(prefix.length) || "/";
  if (path === "/health") {
    return {
      statusCode: 200,
      headers: { ...cors, "content-type": "application/json" },
      body: JSON.stringify({ ok: true, service: "iminevest-binance-relay" })
    };
  }

  if (event.httpMethod !== "GET" || !allowed.has(path)) {
    return {
      statusCode: 404,
      headers: { ...cors, "content-type": "application/json" },
      body: JSON.stringify({ error: "route_not_allowed" })
    };
  }

  const query = event.rawQuery ? `?${event.rawQuery}` : "";
  for (const host of ["https://api.binance.com", "https://data-api.binance.vision"]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(host + path + query, {
        method: "GET",
        headers: { accept: "application/json" },
        signal: controller.signal
      });
      if (!response.ok) continue;
      return {
        statusCode: 200,
        headers: { ...cors, "content-type": response.headers.get("content-type") || "application/json" },
        body: await response.text()
      };
    } catch {
      // Try the second Binance public endpoint.
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    statusCode: 503,
    headers: { ...cors, "content-type": "application/json" },
    body: JSON.stringify({ error: "upstream_unavailable" })
  };
}
