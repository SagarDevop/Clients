# Client Portal — Agency Client Delivery & Progress Management System

A full-stack MERN web application for digital marketing agencies to manage clients, monthly service packages, deliverables, story counters, and client-facing delivery progress.

## Architecture

```
client-portal/
  backend/    # Node.js, Express.js, MongoDB/Mongoose, JWT (HTTP-only cookies), Zod, node-cron
  frontend/   # React, Vite, Tailwind CSS, React Router, Axios, React Hook Form, Zod, Recharts
```

- **Admin Panel (`/admin`)**: Desktop-first dashboard with fixed sidebar, client management, reusable package templates, calendar-based monthly snapshots (`Asia/Kolkata`), deliverable approval workflow (`PLANNED` → `PENDING_APPROVAL` → `APPROVED`), aggregate story counter management, and immutable activity logs.
- **Client Portal (`/portal`)**: Mobile-first interface with bottom navigation on mobile and centered layout on desktop. Clients see only their own `APPROVED` deliverables, approved story counts, and remaining work.

---

## Prerequisites

- Node.js 20+
- npm 10+
- MongoDB (local instance or MongoDB Atlas cluster)

---

## Local Development Setup

### 1. Backend Setup

```bash
cd client-portal/backend
npm install
cp .env.example .env
```

Edit `backend/.env` with your MongoDB URI and secrets:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/client-portal
JWT_SECRET=your-long-random-jwt-secret-at-least-32-chars
COOKIE_SECRET=your-random-cookie-secret
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
ADMIN_EMAIL=admin@agency.com
ADMIN_PASSWORD=ChangeMeStrong123!
```

Create the initial Admin account:

```bash
npm run seed:admin
```

Start the backend development server:

```bash
npm run dev
```

### 2. Frontend Setup

```bash
cd client-portal/frontend
npm install
cp .env.example .env
```

Ensure `frontend/.env` points to your backend API:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

Start the frontend development server:

```bash
npm run dev
```

Open `http://localhost:5173` and sign in with your admin credentials.

---

## Running Tests

The backend includes a Vitest + Supertest + `mongodb-memory-server` integration test suite covering authentication, role-based access control, cross-client isolation, package snapshot immutability, deliverable status transitions, story counter rules, and monthly subscription uniqueness:

```bash
cd client-portal/backend
npm test
```

Build the frontend for production:

```bash
cd client-portal/frontend
npm run build
```

---

## Production Deployment

### 1. Database (MongoDB Atlas)
1. Create a MongoDB Atlas cluster and database user.
2. Obtain the connection string (`MONGODB_URI`).
3. Configure IP allowlist for your backend host.

### 2. Backend (Render / Railway / Node Host)
- **Root Directory**: `client-portal/backend`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Environment Variables**:
  - `NODE_ENV=production`
  - `PORT=5000` (or host-assigned)
  - `MONGODB_URI=<atlas-connection-string>`
  - `JWT_SECRET=<strong-random-32+-char-secret>`
  - `COOKIE_SECRET=<strong-random-secret>`
  - `CLIENT_ORIGIN=https://your-frontend-domain.vercel.app`
  - `ADMIN_EMAIL=<admin-email>`
  - `ADMIN_PASSWORD=<strong-admin-password>`
- Run `npm run seed:admin` once via the host's shell/one-off job to create the initial admin user.

### 3. Frontend (Vercel)
- **Root Directory**: `client-portal/frontend`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variable**:
  - `VITE_API_URL=https://your-backend-domain.onrender.com/api/v1`

> **Cookie Authentication Note**: In production (`NODE_ENV=production`), cookies are issued with `HttpOnly`, `Secure: true`, and `SameSite: none` to support cross-origin Vercel → Render requests over HTTPS. Ensure `CLIENT_ORIGIN` matches your exact Vercel URL without a trailing slash.
