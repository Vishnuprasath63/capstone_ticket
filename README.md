# TicketFlow — Capstone 2026

Full-stack IT helpdesk ticketing platform built as a monorepo.
**Team 1** owns the Auth & User Management module (login, MFA, users, roles & permissions, my profile).

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Repository Structure](#repository-structure)
3. [Prerequisites](#prerequisites)
4. [Environment Setup](#environment-setup)
5. [Keycloak Setup](#keycloak-setup)
6. [MongoDB Atlas Setup](#mongodb-atlas-setup)
7. [Running the Project](#running-the-project)
8. [Seeding the Database](#seeding-the-database)
9. [Default Login Credentials](#default-login-credentials)
10. [API Reference — Team 1](#api-reference--team-1)
11. [Frontend Routes — Team 1](#frontend-routes--team-1)
12. [Role Permissions Matrix](#role-permissions-matrix)
13. [Adding New Users (All Roles)](#adding-new-users-all-roles)
14. [For Other Teams](#for-other-teams)
15. [Troubleshooting](#troubleshooting)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite 8 + React-Bootstrap 5 |
| Backend | Node.js + Express 4 + TypeScript |
| Database | MongoDB Atlas (Mongoose 8) |
| Auth | Keycloak 26.1.3 (standalone JAR, local) |
| Auth middleware | JWKS-RSA JWT validation |

---

## Repository Structure

```
capstone_ticket/
├── frontend/                   # React + Vite app (port 5173)
│   └── src/
│       ├── context/AuthContext.tsx     # Auth state, login, logout, apiHeaders()
│       ├── pages/
│       │   ├── LoginPage.tsx           # SCR-1.1 Login
│       │   ├── MFAVerificationPage.tsx # SCR-1.2 MFA
│       │   ├── UserManagementPage.tsx  # SCR-1.3 User Management
│       │   ├── RolesPermissionsPage.tsx# SCR-1.4 Roles & Permissions
│       │   └── MyProfilePage.tsx       # SCR-1.5 My Profile
│       ├── layouts/AppShell.tsx        # Sidebar + top nav shell
│       ├── routes/AppRoutes.tsx        # Route tree (auto-built from nav config)
│       └── config/navigation.config.ts # All 11 team nav entries
│
├── backend/                    # Express API (port 5000, binds 127.0.0.1)
│   ├── app.ts                  # Express app, CORS, rate limiting, error handler
│   ├── server.ts               # HTTP server entry point
│   ├── .env.example            # Copy → .env and fill in secrets
│   └── src/
│       ├── config/
│       │   ├── db.ts           # MongoDB connection
│       │   └── keycloak.ts     # Keycloak admin REST client
│       ├── middleware/
│       │   ├── auth.ts         # JWT validation (JWKS) + SKIP_KC bypass
│       │   └── rbac.ts         # requirePermission / requireAnyRole guards
│       ├── controllers/
│       │   ├── auth.controller.ts      # login, mfa/verify, logout
│       │   ├── me.controller.ts        # profile, change-password, sessions
│       │   ├── users.controller.ts     # CRUD + KC sync + force-logout
│       │   └── roles.controller.ts     # CRUD roles
│       ├── models/             # Mongoose schemas (user, role, tenant, ticket…)
│       ├── routes/             # Express route files
│       └── scripts/seed.ts     # One-time DB seeder
│
├── .gitignore
└── README.md
```

---

## Prerequisites

Install all of these before starting:

| Tool | Version | Download |
|---|---|---|
| Node.js | 20 LTS or higher | https://nodejs.org |
| Java | 17 or higher (21+ recommended) | https://adoptium.net |
| Git | Any recent version | https://git-scm.com |

> **IBM network users:** MongoDB Atlas DNS is blocked on the corporate network.  
> Use a **mobile hotspot** when running the project. Also ensure `0.0.0.0/0` is whitelisted in Atlas → Network Access.

---

## Environment Setup

### 1. Clone the repo

```bash
git clone https://github.com/Vishnuprasath63/capstone_ticket.git
cd capstone_ticket
```

### 2. Install dependencies

```bash
# Backend
cd backend
npm install

# Frontend (new terminal)
cd frontend
npm install
```

### 3. Create the backend `.env` file

```bash
cd backend
cp .env.example .env
```

Then open `backend/.env` and fill in every value:

```env
NODE_ENV=development
PORT=5000

# MongoDB Atlas connection string (use your cluster URL)
MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/ticketflow?retryWrites=true&w=majority

# Keycloak
KC_URL=http://localhost:8080
KC_REALM=ticketflow
KC_CLIENT_ID=ticketflow-backend
KC_CLIENT_SECRET=<copy from Keycloak Admin → Clients → ticketflow-backend → Credentials>

# Set false for real Keycloak auth, true for dev bypass (no Keycloak needed)
SKIP_KC=false

# Seed script variables — fill BEFORE running npm run seed
SEED_TENANT_NAME=Acme Corp
SEED_TENANT_SLUG=acme
SEED_ADMIN_EMAIL=admin@acme.com
SEED_ADMIN_FIRST_NAME=System
SEED_ADMIN_LAST_NAME=Admin
SEED_ADMIN_KC_SUB=<Keycloak user UUID — see Seeding section>
```

---

## Keycloak Setup

Keycloak is used for login, JWT issuance and session management. It runs **locally as a standalone JAR** — no Docker required.

### Download Keycloak

```
https://www.keycloak.org/downloads  →  Keycloak 26.1.3  →  ZIP download
```

Extract to any folder, e.g. `C:\keycloak\keycloak-26.1.3\`

### Start Keycloak

Open a **dedicated terminal** (keep it running):

**Windows (PowerShell):**
```powershell
$env:JAVA_OPTS_APPEND = "-Dnet.bytebuddy.experimental=true"
cd C:\keycloak\keycloak-26.1.3\bin
.\kc.bat start-dev --http-port=8080
```

**Mac / Linux:**
```bash
export JAVA_OPTS_APPEND="-Dnet.bytebuddy.experimental=true"
cd ~/keycloak/keycloak-26.1.3/bin
./kc.sh start-dev --http-port=8080
```

> The `-Dnet.bytebuddy.experimental=true` flag is required for Java 21+.  
> Wait for the line: `Keycloak 26.1.x on JVM (powered by Quarkus …) started`

### First-time Keycloak Admin Login

1. Open `http://localhost:8080`
2. Click **Administration Console**
3. Login with: `admin` / `admin`

> If the H2 database lock error appears (happens when terminal is force-closed), run:
> ```powershell
> Stop-Process -Name java -Force
> ```
> Then restart Keycloak.

### Create the Realm

1. Top-left dropdown → **Create realm**
2. Realm name: `ticketflow`
3. Click **Create**

### Create the Backend Client

1. Left sidebar → **Clients** → **Create client**
2. Fill in:

| Field | Value |
|---|---|
| Client type | OpenID Connect |
| Client ID | `ticketflow-backend` |
| Name | TicketFlow Backend |

3. Click **Next** → Enable:
   - **Client authentication** → ON
   - **Authorization** → ON
   - **Service accounts roles** → ON
   - **Direct access grants** → ON

4. Click **Next** → **Save**

5. Go to **Credentials** tab → copy the **Client secret** → paste into `backend/.env` as `KC_CLIENT_SECRET`

### Create the Admin User in Keycloak

1. Left sidebar → **Users** → **Add user**
2. Fill in:

| Field | Value |
|---|---|
| Username | `admin@acme.com` |
| Email | `admin@acme.com` |
| First name | `System` |
| Last name | `Admin` |
| Email verified | **ON** |

3. Click **Create**
4. Go to **Credentials** tab → **Set password**:
   - Password: `Password1!`
   - Temporary: **OFF**
5. Click **Save password**

### Get the Keycloak User UUID

1. Stay on the admin user page
2. Go to the **Details** tab
3. Copy the **ID** field (format: `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`)
4. Paste this value into `backend/.env` as `SEED_ADMIN_KC_SUB`

---

## MongoDB Atlas Setup

1. Go to `https://cloud.mongodb.com` and sign in
2. Create a free cluster (M0 tier) — name it anything
3. Under **Database Access** → Add a user with **Read and write to any database**
4. Under **Network Access** → Add IP: `0.0.0.0/0` (allow from anywhere — for dev)
5. Under **Databases** → **Connect** → **Drivers** → copy the connection string
6. Replace `<password>` in the connection string with your DB user's password
7. Paste the full string into `backend/.env` as `MONGODB_URI`

---

## Running the Project

Start each in its own terminal, **in this order**:

### Terminal 1 — Keycloak
```powershell
$env:JAVA_OPTS_APPEND = "-Dnet.bytebuddy.experimental=true"
cd C:\keycloak\keycloak-26.1.3\bin
.\kc.bat start-dev --http-port=8080
```

### Terminal 2 — Backend
```bash
cd backend
npm run dev
```

Expected output:
```
info: MongoDB connected
info: Keycloak admin service account authenticated
info: Server listening on http://127.0.0.1:5000
```

### Terminal 3 — Frontend
```bash
cd frontend
npm run dev
```

Expected output:
```
VITE v8.x.x  ready in xxx ms
➜  Local:   http://localhost:5173/
```

Open `http://localhost:5173` in your browser.

---

## Seeding the Database

Run **once only** after completing both the Keycloak and MongoDB setup above:

```bash
cd backend
npm run seed
```

This creates:
- **Tenant**: Acme Corp (`acme`)
- **4 Roles**: Administrator, Security Admin, Support Agent, Viewer
- **1 Admin user**: `admin@acme.com` linked to the Keycloak UUID in `SEED_ADMIN_KC_SUB`

> If you run seed again it will safely skip existing documents — it is idempotent.

---

## Default Login Credentials

Open `http://localhost:5173` and log in with:

| Field | Value |
|---|---|
| Company / Workspace | **Acme Corp** |
| Email | `admin@acme.com` |
| Password | `Password1!` |

---

## API Reference — Team 1

Base URL: `http://127.0.0.1:5000`

All protected routes require either:
- `Authorization: Bearer <jwt>` — production mode (`SKIP_KC=false`)
- `X-Dev-Email: user@acme.com` — dev bypass mode (`SKIP_KC=true`)

### Auth

| Method | Endpoint | Body | Description |
|---|---|---|---|
| POST | `/api/auth/login` | `{ email, password }` | Login — returns JWT tokens |
| POST | `/api/auth/mfa/verify` | `{ email, password, otp }` | Complete MFA challenge |
| POST | `/api/auth/logout` | `{ refresh_token }` | Revoke refresh token |

### Current User (Me)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/me` | Get current user profile (with roles populated) |
| PATCH | `/api/me` | Update profile (`firstName`, `lastName`, `phone`, `timezone`, `locale`) |
| POST | `/api/me/change-password` | Change password (`currentPassword`, `newPassword`) |
| GET | `/api/me/sessions` | List active Keycloak sessions |
| DELETE | `/api/me/sessions/:sessionId` | Revoke a specific session |

### Users (requires ADMIN or SECURITY_ADMIN role)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/users?page=1&limit=20&search=&status=` | List users (paginated) |
| POST | `/api/users` | Create user (`firstName`, `lastName`, `email`, `roleIds[]`) |
| GET | `/api/users/:id` | Get single user |
| PATCH | `/api/users/:id` | Update user (`firstName`, `lastName`, `phone`, `status`, `roleIds[]`) |
| POST | `/api/users/:id/force-logout` | Revoke all Keycloak sessions for a user |

### Roles (requires ADMIN or SECURITY_ADMIN role)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/roles` | List all roles |
| POST | `/api/roles` | Create role (`name`, `code`, `description`, `permissions[]`) |
| GET | `/api/roles/:id` | Get single role |
| PATCH | `/api/roles/:id` | Update role (`name`, `description`, `permissions[]`) |
| PATCH | `/api/roles/:id/status` | Set role status (`ACTIVE` or `INACTIVE`) |

### Response envelope

All endpoints return:
```json
{
  "success": true,
  "data": { ... },
  "message": "optional success message"
}
```

Error responses:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human readable message"
  }
}
```

Paginated list responses:
```json
{
  "success": true,
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 3,
    "totalPages": 1
  }
}
```

---

## Frontend Routes — Team 1

| Route | Page | Description |
|---|---|---|
| `/login` | LoginPage | Email/password login form |
| `/mfa` | MFAVerificationPage | TOTP 6-digit code entry |
| `/users/list` | UserManagementPage | Create, edit, activate/deactivate users |
| `/users/roles` | RolesPermissionsPage | Create, edit, clone roles + permission matrix |
| `/users/profile` | MyProfilePage | Edit profile, change password, MFA, sessions |

Default route `/` redirects to `/users/list`.

---

## Role Permissions Matrix

| Permission | Administrator | Security Admin | Support Agent | Viewer |
|---|:---:|:---:|:---:|:---:|
| Manage users (CRUD) | ✓ | ✓ | — | — |
| Manage roles (CRUD) | ✓ | ✓ | — | — |
| View audit logs | ✓ | ✓ | — | — |
| Create/update tickets | ✓ | — | ✓ (team) | — |
| View tickets | ✓ | — | ✓ (team) | ✓ (own) |
| View reports | ✓ | — | — | ✓ |
| All other modules | ✓ | — | — | — |

---

## Adding New Users (All Roles)

To create a user for any role, do **both** steps:

### Step 1 — Create in Keycloak
1. Go to `http://localhost:8080` → realm `ticketflow` → **Users** → **Add user**
2. Set username = email, enable **Email verified**, click **Create**
3. Go to **Credentials** tab → set a password → **Temporary OFF** → **Save**

### Step 2 — Create in the App
1. Log in as `admin@acme.com`
2. Go to **User Management** → **＋ Add User**
3. Enter the same email used in Keycloak
4. Select the role:
   - **Administrator** — full system access
   - **Security Admin** — manage users, roles, audit logs
   - **Support Agent** — create and resolve tickets
   - **Viewer** — read-only access

### Suggested test accounts

| Email | Password | Role |
|---|---|---|
| `admin@acme.com` | `Password1!` | Administrator *(seeded)* |
| `secadmin@acme.com` | `Password1!` | Security Admin |
| `agent@acme.com` | `Password1!` | Support Agent |
| `viewer@acme.com` | `Password1!` | Viewer |

---

## For Other Teams

### Dev mode without Keycloak (SKIP_KC=true)

If you want to develop your pages **without setting up Keycloak**, set `SKIP_KC=true` in `backend/.env` and restart the backend.

In this mode:
- No JWT tokens are needed
- Send `X-Dev-Email: admin@acme.com` header with every API request
- The backend looks up the user by email directly in MongoDB
- `apiHeaders()` in the frontend handles this automatically once you are logged in

**Login in SKIP_KC mode:**
1. Open `http://localhost:5173`
2. Select **Acme Corp**, enter `admin@acme.com` and **any password**
3. You are in — no Keycloak required

> **Never set SKIP_KC=true in production.** It bypasses all token validation.

---

### Team route and module reference

Each team owns specific frontend routes and backend permission modules. Use these exact module names in `requirePermission()` calls and `requiredPermission` nav entries.

| Team | Frontend paths | Permission modules |
|---|---|---|
| **Team 1** – Auth | `/users/list`, `/users/roles`, `/users/profile` | `users`, `roles` |
| **Team 2** – Customers | `/customers/organizations`, `/customers/contacts`, `/customers/assets` | `customers`, `organizations`, `contacts`, `assets` |
| **Team 3** – Tickets | `/tickets/all`, `/tickets/mine`, `/tickets/catalogue`, `/tickets/new` | `tickets`, `service_catalogue` |
| **Team 4** – Queues | `/queues/list`, `/queues/views` | `queues`, `saved_views` |
| **Team 5** – Messages | `/conversations` | `messages` |
| **Team 6** – Workflow | `/workflow/rules`, `/workflow/sla` | `workflow`, `sla` |
| **Team 7** – Notifications | `/notifications/inbox`, `/notifications/channels` | `notifications`, `channels` |
| **Team 8** – Knowledge | `/knowledge-base/articles`, `/knowledge-base/canned` | `knowledge_base`, `canned_responses` |
| **Team 9** – ITIL | `/incidents/list`, `/incidents/problems`, `/incidents/changes` | `incidents`, `problems`, `changes` |
| **Team 10** – Reports | `/reports/dashboards`, `/reports/audit` | `reports`, `audit` |
| **Team 11** – Config | `/config/general`, `/config/fields`, `/config/integrations` | `configuration`, `custom_fields`, `integrations` |

---

### How to register your pages in the nav

Your team's routes are **already pre-registered** in `frontend/src/config/navigation.config.ts` as placeholders that render a "Coming Soon" screen. Replace the `placeholder(...)` call for your route with a real lazy import.

**Example — Team 3 replacing the All Tickets placeholder:**

```ts
// Before (in navigation.config.ts):
{
  id: "tickets-all",
  label: "All Tickets",
  icon: "bi-ticket",
  path: "/tickets/all",
  teamOwner: 3,
  element: placeholder(3, "Team 3 – Tickets", "All Tickets"),  // ← replace this
  requiredPermission: { module: "tickets", action: "READ" },
},

// After:
{
  id: "tickets-all",
  label: "All Tickets",
  icon: "bi-ticket",
  path: "/tickets/all",
  teamOwner: 3,
  element: lazy(() => import("../modules/team03-tickets/pages/AllTicketsPage")),  // ← your file
  requiredPermission: { module: "tickets", action: "READ" },
},
```

Put your page file at: `frontend/src/modules/team0X-<name>/pages/YourPage.tsx`

> Do **not** change `id`, `path`, `teamOwner`, or `requiredPermission` — other teams depend on these.

---

### Shared TypeScript types

All auth-related types are in `frontend/src/types/auth.types.ts`. **Do not redefine these in your own files** — import them directly.

```ts
import type { CurrentUser, Permission, PermissionAction, DataScope, UserStatus } from '../../types/auth.types';
```

| Type | Values |
|---|---|
| `UserStatus` | `"ACTIVE"` \| `"INACTIVE"` \| `"LOCKED"` \| `"INVITED"` |
| `PermissionAction` | `"CREATE"` \| `"READ"` \| `"UPDATE"` \| `"DELETE"` \| `"EXPORT"` \| `"APPROVE"` |
| `DataScope` | `"OWN"` \| `"TEAM"` \| `"DEPARTMENT"` \| `"ALL"` |

`CurrentUser` shape (what `useAuth().currentUser` returns):

```ts
{
  id: string                  // MongoDB _id
  firstName: string
  lastName: string
  email: string
  roleIds: string[]           // array of role _id strings
  teamIds: string[]           // array of team _id strings
  status: UserStatus
  authenticationProvider: string
  mfa: { enabled: boolean }
  roles: Array<{              // populated role objects
    name: string              // e.g. "Administrator"
    code: string              // e.g. "ADMIN"
    permissions: Array<{
      module: string
      actions: PermissionAction[]
      dataScope: DataScope
    }>
  }>
  avatarUrl?: string
}
```

---

### How to use the Auth context

Import `useAuth` in any page component:

```tsx
import { useAuth } from '../../context/AuthContext';

const MyPage: React.FC = () => {
  const { currentUser, apiHeaders } = useAuth();

  useEffect(() => {
    fetch('http://127.0.0.1:5000/api/your-endpoint', {
      headers: { ...apiHeaders(), 'Content-Type': 'application/json' },
    })
      .then(res => res.json())
      .then(data => console.log(data));
  }, []);
};
```

`apiHeaders()` automatically returns the right header for whichever mode is active:
- `{ Authorization: "Bearer <jwt>" }` — production (`SKIP_KC=false`)
- `{ X-Dev-Email: "admin@acme.com" }` — dev bypass (`SKIP_KC=true`)

### How to read the current user

```tsx
const { currentUser } = useAuth();

currentUser.id                  // MongoDB _id
currentUser.email               // user's email
currentUser.firstName           // first name
currentUser.lastName            // last name
currentUser.roles[0].name       // e.g. "Administrator"
currentUser.roles[0].code       // e.g. "ADMIN"
currentUser.roles[0].permissions // array of { module, actions[], dataScope }
currentUser.roleIds             // array of role ID strings
currentUser.status              // "ACTIVE" | "INACTIVE" | "LOCKED" | "INVITED"
currentUser.mfa.enabled         // boolean
```

### Backend multi-tenancy

Every MongoDB document has a `tenantId` field. The backend injects `req.tenantId` automatically from the authenticated user — **do not pass tenantId in request bodies**, it is always set server-side.

Your controllers can read it as:
```ts
const tenantId = req.tenantId!;   // always present on authenticated routes
```

### Protect your backend routes

```ts
import { authenticate } from '../middleware/auth';
import { requirePermission, requireAnyRole } from '../middleware/rbac';

// Only users with READ on 'tickets' module can access this
router.get('/tickets', authenticate, requirePermission('tickets', 'READ'), listTickets);

// Only ADMIN or SECURITY_ADMIN roles
router.delete('/tickets/:id', authenticate, requireAnyRole(['ADMIN', 'SECURITY_ADMIN']), deleteTicket);
```

Available permission module names: see the **Team route and module reference** table above.

---

## Troubleshooting

### `Authentication token is required` errors in backend logs on startup
The frontend page loaded before login was confirmed. This is fixed — the app now shows "Verifying session…" spinner until the stored token is validated. If it still happens, clear browser sessionStorage and log in again.

### `MongoDB: getaddrinfo ENOTFOUND` or SSL errors
You are on the IBM corporate network. Switch to a **mobile hotspot** — Atlas DNS is blocked on IBM Wi-Fi.

### Keycloak H2 lock error on startup
```
Unable to acquire JDBC Connection … lock timeout
```
Fix:
```powershell
Stop-Process -Name java -Force
# Wait 5 seconds, then restart Keycloak normally
```

### `KC_CLIENT_SECRET` not working / 401 on login
1. Go to `http://localhost:8080` → realm `ticketflow` → **Clients** → `ticketflow-backend`
2. **Credentials** tab → **Regenerate** → copy the new secret
3. Paste into `backend/.env` as `KC_CLIENT_SECRET`
4. Restart the backend

### User can log into Keycloak but API returns 404 / wrong user
The MongoDB user record is not linked to the Keycloak UUID. Either:
- Delete the MongoDB user and recreate via **User Management** in the app (recommended)
- Or manually set `externalIdentityId` on the MongoDB document to the Keycloak user's UUID

### `SKIP_KC=true` mode — all users share the same session
Dev bypass mode (`SKIP_KC=true`) skips Keycloak entirely. Any email in `X-Dev-Email` will be looked up directly in MongoDB. Use this only for local development when Keycloak is not running.

### Port conflicts
- Backend must be on port `5000` (configured in `.env` as `PORT=5000`)
- Frontend runs on `5173` (Vite default)
- Keycloak runs on `8080`
- Make sure nothing else is using these ports

### `npm run seed` fails with "missing environment variables"
Make sure `backend/.env` has all these set before seeding:
```
MONGODB_URI, SEED_TENANT_NAME, SEED_TENANT_SLUG,
SEED_ADMIN_EMAIL, SEED_ADMIN_FIRST_NAME, SEED_ADMIN_LAST_NAME, SEED_ADMIN_KC_SUB
```
