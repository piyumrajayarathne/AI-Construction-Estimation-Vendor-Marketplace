# AURABUILD Frontend

React workspace for **AURABUILD** — Construction Intelligence.

Customers register, manage projects, upload documents, review extracted information, and use the marketplace and vendor APIs.

## Stack

- React 18 + TypeScript
- Vite
- Tailwind CSS
- React Router
- TanStack React Query
- `fetch` (no Axios)

## Install and run

```bash
npm install
npm run dev
```

The Vite dev server listens on `http://127.0.0.1:43123` and proxies `/api` to `http://127.0.0.1:8000`. Start the FastAPI backend before using API-backed pages.

```bash
npm run build
npm run preview
```

## Screens

- Login and registration (`customer` or `vendor`; no self-admin)
- Customer dashboard (counts from owned projects only)
- Project list, create, details, edit, documents, activity
- PDF upload, list, details, status, and page-chunk viewer
- Masonry Estimation Results (pending / unavailable — never a generated BOQ)
- AI assistant workspace (violet; shows not connected when no LLM)
- Vendor workspace overview, profile, approval-gated product/service drafts, and CRUD backed by the vendor API
- Marketplace listing discovery, customer orders, bookings, quotation requests, and vendor transaction inbox
- Admin overview, account management, vendor approval, and audit activity

## API client

JWT is stored in `localStorage` as `aurabuild_access_token` and sent as `Authorization: Bearer <token>`.

All services use the same-origin `/api` paths. Vite proxies them to the local backend in development; the production Nginx image proxies them to the `backend` service.
