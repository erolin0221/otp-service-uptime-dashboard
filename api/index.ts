import express from "express";
import type { IncomingMessage, ServerResponse } from "http";
import { recordPing, readAllStatus } from "../lib/storage";

const app = express();
app.use(express.json());

app.get(["/", "/api/index"], (_req, res) => {
  res.type("html").send(`<!doctype html>
  <html>
    <head>
      <meta charset=\"utf-8\" />
      <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />
      <title>Pi Dashboard</title>
      <style>
        body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; padding: 24px; }
        h1 { margin: 0 0 16px; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #ddd; padding: 8px; }
        th { background: #f4f4f4; text-align: left; }
        .up { color: #0a7f00; font-weight: 600; }
        .down { color: #b00020; font-weight: 600; }
        .muted { color: #666; }
      </style>
    </head>
    <body>
      <h1>Pi Dashboard</h1>
      <div class=\"muted\">Refreshes every 5s. Threshold: 2 minutes.</div>
      <table>
        <thead>
          <tr>
            <th>Device</th>
            <th>IP</th>
            <th>Last Seen</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody id=\"rows\"></tbody>
      </table>
      <script>
        const thresholdMs = 2 * 60 * 1000;
        async function load() {
          const resp = await fetch('/api/status?thresholdMs=' + thresholdMs);
          const data = await resp.json();
          const tbody = document.getElementById('rows');
          tbody.innerHTML = data.map(function(row) {
            const last = new Date(row.lastSeenMs).toLocaleString();
            const status = row.isUp ? '<span class="up">UP</span>' : '<span class="down">DOWN</span>';
            return '<tr>' +
              '<td>' + row.deviceKey + '</td>' +
              '<td>' + row.ipAddress + '</td>' +
              '<td>' + last + '</td>' +
              '<td>' + status + ' <span class="muted">(' + Math.round(row.msSinceLastSeen/1000) + 's)</span></td>' +
            '</tr>';
          }).join('');
        }
        load();
        setInterval(load, 5000);
      </script>
    </body>
  </html>`);
});

// Ping endpoint for IoT devices
// Usage: GET /api/ping?deviceKey=DEVICE123
// Optional: POST with JSON { deviceKey: "..." }
app.all("/api/ping", async (req, res) => {
  try {
    const nowMs = Date.now();
    const ipAddress = (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim() || req.socket.remoteAddress || "";
    const deviceKey = (req.method === "POST" ? (req.body?.deviceKey as string | undefined) : undefined) || (req.query?.deviceKey as string | undefined);
    if (!deviceKey) {
      res.status(400).json({ error: "Missing deviceKey" });
      return;
    }
    const record = await recordPing(deviceKey, ipAddress, nowMs);
    res.json({ ok: true, record });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

// Status endpoint for dashboard
app.get("/api/status", async (req, res) => {
  try {
    const thresholdMs = Math.max(0, parseInt(String(req.query.thresholdMs ?? "120000"), 10) || 120000);
    const nowMs = Date.now();
    const rows = await readAllStatus(thresholdMs, nowMs);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

export default (req: IncomingMessage, res: ServerResponse): void => {
  (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
};