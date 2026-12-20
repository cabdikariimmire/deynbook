# DeynBook REST API Reference (`/api/v1`)

All endpoints return JSON envelopes:
- Success: `{ "success": true, "data": ..., "meta": { "page", "limit", "total", "totalPages" } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`

All monetary amounts are **integer minor currency units** (e.g., `$10.50` = `1050`).
State-changing authenticated requests (`POST`, `PUT`, `PATCH`, `DELETE`) require HTTP-only auth cookies plus the `X-CSRF-Token` header matching the `deynbook_csrf` cookie.

## Endpoints

### Authentication (`/api/v1/auth`)
- `GET /setup-status` — Returns `{ needsSetup, csrfToken }`.
- `GET /csrf` — Issues/returns CSRF cookie token.
- `POST /setup` — Initial Business + Owner bootstrap (allowed only when database has zero users).
- `POST /register-business` — Creates a new isolated Business + Owner workspace.
- `POST /login` — Authenticates user and sets HTTP-only access + refresh cookies.
- `POST /refresh` — Rotates refresh token and issues new cookies (with reuse detection).
- `POST /logout` — Revokes refresh session and clears cookies.
- `GET /me` — Current authenticated user and business profile.
- `PATCH /profile` — Updates current user's name/phone.
- `POST /change-password` — Verifies current password, updates hash, revokes sessions.
- `POST /forgot-password` — Generates 30-minute hashed reset token.
- `POST /reset-password` — Resets password using valid token.

### Users (`/api/v1/users`) — `OWNER` only
- `GET /` — List business users.
- `POST /` — Create `OWNER`, `MANAGER`, or `EMPLOYEE` (with `customerAccessMode: ALL | ASSIGNED`).
- `PATCH /:id` — Update role, active status, permitted customers, or password.

### Customers (`/api/v1/customers`)
- `GET /` — Paginated search (`search`, `status`, `debtStatus`, `sortBy`, `sortDir`).
- `GET /export.xlsx` — Excel export (`OWNER`, `MANAGER`).
- `POST /` — Create customer (`CUS-000001`).
- `GET /:id` — Customer financial profile + payment progress + overdue summary.
- `PATCH /:id` — Edit customer profile/notes.
- `POST /:id/archive` & `POST /:id/restore` — Archive/restore (`OWNER`, `MANAGER`).
- `DELETE /:id` — `OWNER` only; blocked (`409`) if customer has any debt or payment history.
- `GET /:id/ledger` — Chronological ledger (`Date | Description | Debit | Credit | Running Balance`).
- `GET /:id/statement.pdf` — Downloadable PDFKit customer statement.

### Debts (`/api/v1/debts`)
- `GET /` — Paginated debts (`customerId`, `paymentStatus`, `overdueOnly`, `category`, `includeReversed`, `from`, `to`, `search`).
- `POST /` — Issue debt (`DBT-000001`) inside MongoDB transaction; supports `Idempotency-Key`.
- `GET /:id` — Debt details with payment allocations.

### Payments (`/api/v1/payments`)
- `GET /` — Paginated payments (`customerId`, `method`, `includeReversed`, `from`, `to`, `search`).
- `POST /` — Record payment (`PAY-000001`, `RCT-000001`) with `Idempotency-Key`, overpayment guard, and FIFO or `targetDebtId` allocation inside MongoDB transaction.
- `GET /:id` — Payment details and allocations.
- `GET /:id/receipt.pdf` — Official PDFKit payment receipt.

### Transactions & Reversals
- `GET /api/v1/transactions` — Unified chronological stream of Debts, Payments, and Reversals.
- `GET /api/v1/reversals` — List financial reversals (`OWNER`, `MANAGER`).
- `POST /api/v1/reversals` — `OWNER` only; reverses an unallocated Debt or a Payment (`REV-000001`) inside a MongoDB transaction.

### Dashboard, Reports, Reminders, Notifications, Settings & Audit Logs
- `GET /api/v1/dashboard/summary` — Period activity KPIs, as-of balances, area chart series, status donut with separate overdue callout, recent transactions, top customers, upcoming deadlines.
- `GET /api/v1/reports/overview` — Period debt/collections, payment methods, outstanding list, and aging (`OWNER`, `MANAGER`).
- `GET /api/v1/reports/aging` — 7 aging groups (`Not yet due`, `1-7`, `8-30`, `31-60`, `61-90`, `>90`, `No due date`).
- `GET /api/v1/reports/export.pdf` & `GET /api/v1/reports/export.xlsx` — PDFKit and ExcelJS report exports.
- `GET /api/v1/reminders/candidates`, `GET /api/v1/reminders`, `POST /api/v1/reminders/whatsapp` — WhatsApp reminder queue, history, and reviewed link logging.
- `GET /api/v1/notifications`, `POST /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`.
- `GET /api/v1/settings`, `PATCH /api/v1/settings` (`OWNER` only; locks currency once transactions exist).
- `GET /api/v1/activity-logs` (`OWNER`, `MANAGER`).
