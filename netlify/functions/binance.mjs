const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store"
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "content-type": "application/json" }
  });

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

export default async function handler(request) {
  if (request.method === "OPTIONS") return new Response("", { status: 204, headers: cors });
  const url = new URL(request.url);
  let path = url.searchParams.get("route") || url.pathname;
  for (const prefix of ["/.netlify/functions/binance", "/v1/binance"]) {
    if (path.startsWith(prefix)) path = path.slice(prefix.length) || "/";
  }
  if (path === "/health") return json({ ok: true, service: "iminevest-binance-relay" });
  if (request.method !== "GET" || !allowed.has(path)) return json({ error: "route_not_allowed", path }, 404);

  for (const host of ["https://api.binance.com", "https://api1.binance.com", "https://api2.binance.com", "https://api3.binance.com", "https://api4.binance.com", "https://data-api.binance.vision"]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(host + path + url.search, {
        headers: { accept: "application/json" },
        signal: controller.signal
      });
      if (!response.ok) continue;
      return new Response(await response.text(), {
        status: 200,
        headers: { ...cors, "content-type": response.headers.get("content-type") || "application/json" }
      });
    } catch {
      // Try the fallback endpoint.
    } finally {
      clearTimeout(timer);
    }
  }
  return json({ error: "upstream_unavailable" }, 503);
}
