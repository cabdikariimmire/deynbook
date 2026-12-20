# DeynBook Production Deployment Guide

## 1. Database Requirement (MongoDB Atlas / Replica Set)
DeynBook uses multi-document ACID transactions for financial operations (`createDebt`, `recordPayment`, `authorizeReversal`).
- **Recommended**: MongoDB Atlas (M0/M10+ clusters are replica sets out of the box).
- **Self-hosted MongoDB**: Enable `replication.replSetName: rs0` in `mongod.conf` and initialize the replica set (`rs.initiate()`).
- Keep `REQUIRE_REPLICA_SET=true` in production so the server refuses to boot against a non-transactional standalone node.

## 2. Production Environment Variables (`backend/.env`)
- `NODE_ENV=production`
- `PORT=5000`
- `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/deynbook?retryWrites=true&w=majority`
- `JWT_ACCESS_SECRET` — 64-byte random hex secret
- `JWT_REFRESH_SECRET` — separate 64-byte random hex secret
- `CLIENT_URL=https://app.yourdomain.com`
- `COOKIE_SECURE=true` (requires HTTPS termination at reverse proxy / load balancer)

## 3. Build & Run
```bash
npm run install:all
npm run build
# Start backend
NODE_ENV=production node backend/dist/server.js
```
Serve `frontend/dist` behind Nginx, Caddy, Cloudflare Pages, or Vercel, and proxy `/api/*` to the Node.js backend with `X-Forwarded-For` and `X-Forwarded-Proto` headers preserved.

## 4. Security Checklist
- Terminate TLS (HTTPS) and enable HSTS.
- Never run `npm run seed` in production.
- Back up MongoDB daily with point-in-time recovery enabled on Atlas.
- Restrict database network access to your backend server's egress IPs.
