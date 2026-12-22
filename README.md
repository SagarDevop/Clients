

### 4. WebSocket & Render Free Keep-Alive Notes
- **WebSocket Endpoint**: `/ws` (authenticated via `cp_auth` cookie or `?token=` JWT, with 30-second server ping/pong heartbeat and automatic client reconnection).
- **Lightweight Health Check**: `GET /health` returns `200 { "status": "ok" }` with no database queries and no secrets.
- **Render Free Instance Behaviour**:
  - Render Free instances sleep after ~15 minutes without inbound traffic.
  - If you configure an external uptime monitor (e.g., UptimeRobot / Better Stack) to ping `https://your-backend.onrender.com/health` every 12 minutes, note that this can consume nearly the entire **750-hour monthly free-instance allowance**. A free Render service is not guaranteed to stay permanently awake.
  - For reliable always-on production usage with persistent WebSockets, use a paid Render compute instance.
