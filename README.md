# DeynBook — Production-Oriented Debt Management System

**DeynBook** is a full-stack MERN + TypeScript financial SaaS application built for small businesses and individuals to manage customer debts, record manual payments (EVC Plus, Zaad, Sahal, Cash, Bank Transfer), calculate exact outstanding balances in integer minor units, monitor overdue debts, send reviewed WhatsApp reminders, and export PDF/Excel financial reports.

## Project Structure

```text
deynbook/
  frontend/        # React 18 + Vite + TypeScript + Tailwind CSS + Shadcn UI + RTK Query
  backend/         # Node.js + Express + TypeScript + Mongoose + PDFKit + ExcelJS
  e2e/             # Playwright end-to-end tests
  docs/            # API reference & deployment guide
  .env.example
  package.json
```

## Key Financial & Security Guarantees

- **Zero floating-point math**: All monetary values are stored and calculated strictly as safe integer minor currency units (e.g. `$10.50` = `1050` cents).
- **MongoDB ACID Transactions**: Debt creation, payment recording, FIFO / specific-debt allocation, and financial reversals execute inside MongoDB replica-set transactions (`session.withTransaction`).
- **Concurrency & Duplicate Protection**: Document-level write locking on `Customer` prevents concurrent overpayment races, and unique `Idempotency-Key` indexes prevent duplicate payment submissions.
- **Auditable Ledger**: Posted transactions are never silently edited or deleted. Only `OWNER` accounts can authorize `FinancialReversal` entries with audit reasons; debts with active payment allocations cannot be reversed until their payments are reversed first.
- **Authentication & RBAC**: HTTP-only JWT access & refresh cookies with refresh-token rotation + reuse detection, double-submit CSRF protection (`X-CSRF-Token`), bcrypt password hashing, rate limiting, and `OWNER` / `MANAGER` / `EMPLOYEE` permissions enforced on the backend. Tokens are never stored in `localStorage`.
- **Multi-Tenant Isolation**: Every business-owned record is scoped by `businessId`; cross-business requests are rejected.
- **PWA Safety**: Static shell caching only; the service worker (`frontend/public/sw.js`) strictly bypasses `/api/` so sensitive financial responses are never cached.

## Quick Start (Local Development)

### Prerequisites
- Node.js 20+ (tested on Node 24)
- MongoDB 7+ / 8+ (`mongod`) or MongoDB Atlas connection string

### 1. Configure Environment
Copy `.env.example` to `backend/.env` and update secrets as needed.

### 2. Install Dependencies
```powershell
npm.cmd run install:all
```

### 3. Start Local MongoDB Replica Set (Transactions Enabled)
MongoDB multi-document transactions require a replica set. Start the local single-node replica set (`rs0` on port `27018`):
```powershell
npm.cmd run mongo:rs
```

### 4. Optional Development Seed Data
> Never run the seed script in production (`NODE_ENV=production` is blocked).
```powershell
npm.cmd run seed
```
Demo accounts created by the seed script:
- **OWNER**: `owner@deynbook.so` / `Owner@123456`
- **MANAGER**: `manager@deynbook.so` / `Manager@123456`
- **EMPLOYEE**: `employee@deynbook.so` / `Employee@123456`

### 5. Run Backend & Frontend
```powershell
npm.cmd run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1`

## Verification Commands

```powershell
npm.cmd run typecheck   # TypeScript checks for backend and frontend
npm.cmd run lint        # ESLint across backend/src and frontend/src
npm.cmd run test        # Vitest + Supertest integration & concurrency suite (real MongoDB replica set)
npm.cmd run build       # Production builds (backend/dist + frontend/dist)
npm.cmd run test:e2e    # Playwright end-to-end browser verification
```

## Documentation
- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)

## Known v1 Scope Boundaries
- **Manual Payment Recording**: Payments via EVC Plus, Zaad, Sahal, Cash, and Bank Transfer are manually recorded with optional reference numbers; DeynBook does not simulate external telco confirmations.
- **WhatsApp Click-to-Chat**: Reminders require explicit user review before opening `https://wa.me/...` and are logged as `REVIEWED_AND_OPENED` (never falsely marked `DELIVERED` without an external WhatsApp Business webhook).
- **Online Connectivity Required for Financial Writes**: Financial submissions are blocked when offline until a conflict-safe offline sync engine is introduced.
- **Password Reset Delivery**: `POST /api/v1/auth/forgot-password` generates cryptographic reset tokens; integrate an SMTP/transactional email provider in `backend/src/services/authService.ts` for production email dispatch.
