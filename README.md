# StagePass — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)** using **Node.js / TypeScript (Express)**, **React + Tailwind CSS (Vite)**, and **Supabase (PostgreSQL)**.

---

## Key Features

- **JWT Authentication & Role-Based Access Control**
  - User registration (`POST /api/auth/register`) and login (`POST /api/auth/login`) with `bcryptjs` password hashing and signed JWTs.
  - Supports `user` and `admin` roles selectable at registration (or via optional `adminCode`).
- **Event Management & Multi-Criteria Search**
  - Upcoming events feed (`GET /api/events`) filtered strictly to future events and sorted chronologically.
  - Flexible search (`GET /api/events/search`) by **name**, **venue**, **category**, **date range**, and **price range**.
  - Admin-only event creation, editing, deletion, and seat top-ups (`POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`).
  - Unique `eventCode` enforcement (case-insensitive & trimmed) at both service and PostgreSQL index levels.
- **Atomic Ticket Booking & Cancellation (Supabase RPCs)**
  - PostgreSQL `PL/pgSQL` RPC functions (`book_event_tickets`, `cancel_event_booking`, `add_event_seats`) use `SELECT ... FOR UPDATE` row-level locks to prevent overselling under concurrent requests.
  - Enforces whole-number ticket counts (`>= 1`), seat capacity limits, no booking of past events, price snapshot at booking time (`totalPrice = ticketPrice * tickets`), ownership-checked cancellation before event start, double-cancellation prevention, and automatic seat restoration.
- **Modern React + Tailwind SPA (Light & Dark Mode)**
  - Responsive UI with a persistent **Light / Dark theme toggle** (`stagepass_theme`), **Authentication Portal**, **Upcoming Events Dashboard** (with live search/filters and disabled states for Sold Out / Started events), **Interactive Booking Modal**, **My Bookings** timeline, and **Admin Event Studio**.

---

## Screenshots

### 1. Sign In & Registration Portal
![Auth Portal](docs/screenshots/01-auth-login.png)

### 2. Upcoming Events Dashboard & Search Filters
![Upcoming Events Dashboard](docs/screenshots/02-upcoming-events.png)

### 3. Ticket Booking Modal
![Booking Modal](docs/screenshots/03-booking-modal.png)

### 4. My Bookings & Cancellation
![My Bookings](docs/screenshots/04-my-bookings.png)

### 5. Admin Event Studio
![Admin Studio](docs/screenshots/05-admin-studio.png)

---

## Project Structure

```text
.
├── backend/
│   ├── src/
│   │   ├── config/          # Environment validation (Supabase & JWT config)
│   │   ├── controllers/     # Express HTTP controllers
│   │   ├── errors/          # Typed AppError hierarchy
│   │   ├── middleware/      # JWT auth, Admin guard, centralized error handler
│   │   ├── repositories/    # Repository interfaces & Supabase PostgreSQL implementations
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # Business logic (AuthService, EventService, BookingService)
│   │   ├── types/           # Shared domain types
│   │   ├── utils/           # Input validation helpers
│   │   ├── app.ts           # Express app factory (dependency-injected)
│   │   └── server.ts        # Production bootstrap connected to Supabase
│   └── tests/               # Vitest + Supertest TDD suites
├── frontend/
│   ├── src/
│   │   ├── api/             # Typed REST API client
│   │   ├── components/      # AuthScreen, Navbar, EventFilters, EventCard, BookingModal, MyBookingsPage, AdminStudio
│   │   ├── App.tsx          # Main SPA container
│   │   └── types.ts         # Frontend domain types
│   └── tests/               # Vitest + React Testing Library UI tests
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql   # Tables, unique indexes, constraints, RLS, triggers
│   │   └── 002_booking_rpcs.sql     # Atomic book/cancel/add-seats PL/pgSQL RPCs
│   └── seed.sql                     # Sample upcoming events
├── docs/screenshots/        # Application UI screenshots
├── prompts/                 # Raw exported AI conversation history
├── .env.example             # Environment variable template
└── package.json             # Root workspace scripts
```

---

## Setup & Local Development

### Prerequisites
- **Node.js** v18+ (tested on Node v26.15.0)
- **npm**
- A **Supabase** project (free tier works great)

### 1. Configure Supabase Database
1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** in your Supabase dashboard and run the migration scripts in order:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_booking_rpcs.sql`
3. *(Optional)* Run `supabase/seed.sql` to populate sample upcoming events across Concert, Conference, Sports, and Theatre categories.

### 2. Configure Environment Variables
Copy `.env.example` to `.env` at the project root (or inside `backend/.env`) and fill in your Supabase credentials:

```env
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SUPABASE_ANON_KEY=your-supabase-anon-key

JWT_SECRET=replace-with-a-strong-random-secret-key-min-32-chars
JWT_EXPIRES_IN=24h
ADMIN_INVITE_CODE=INCUBYTE-ADMIN-2026

PORT=4000
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
```

> **Creating an Admin user:** On the **Create Account** tab in the UI, select the **Admin** role (or pass `"role": "admin"` in `POST /api/auth/register`). Admin users get direct **Add Event**, **Edit**, **Delete**, and **+25 Seats** controls on the dashboard as well as the full **Admin Event Studio**.

### 3. Install Dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

*(On Windows PowerShell if script execution policy blocks `npm.ps1`, use `npm.cmd`.)*

### 4. Run Backend & Frontend Locally

Start the backend API (`http://localhost:4000`):
```bash
npm run dev:backend
```

Start the frontend SPA (`http://localhost:5173`, automatically proxying `/api` to port `4000`):
```bash
npm run dev:frontend
```

---

## API Reference

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user (`adminCode` optional for admin role) |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `GET` | `/api/auth/me` | Protected | Get currently authenticated user profile |
| `GET` | `/api/events` | Protected | List all upcoming events sorted by date/time |
| `GET` | `/api/events/search` | Protected | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin | Create a new event (enforces unique `eventCode`) |
| `PUT` | `/api/events/:id` | Admin | Update event details (enforces unique `eventCode`) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically add seats (`{ "seats": 50 }`) |
| `POST` | `/api/events/:id/book` | Protected | Atomically book tickets (`{ "tickets": 2 }`) |
| `GET` | `/api/bookings/me` | Protected | List logged-in user's bookings with event metadata |
| `POST` | `/api/bookings/:id/cancel` | Owner | Cancel booking before event start and restore seats |

---

## Test Report

Run all tests across backend and frontend:

```bash
npm --prefix backend run test:coverage
npm --prefix frontend test
```

### Latest Observed Results
- **Backend (`Vitest` + `Supertest`)**: **4 test files passed, 39 / 39 tests passed**
  - `tests/auth.test.ts` — 10 passed (registration with user/admin role & admin invite code, invalid role rejection, duplicate email, login, JWT verification)
  - `tests/events.test.ts` — 10 passed (Admin RBAC, unique `eventCode` on create/update, upcoming filter, multi-filter search, invalid range rejection, delete)
  - `tests/bookings.test.ts` — 8 passed (whole-number ticket validation, seat capacity checks, past-event guard, price snapshot, `add-seats`, `bookings/me`, owner-only cancellation, seat restoration, double-cancel prevention)
  - `tests/supabaseRepositories.test.ts` — 11 passed (config validation, Postgres `23505` conflict mapping, PostgREST query/filter builders, RPC error mapping)
  - **Code Coverage (`v8`)**: **91.74% Statements / Lines**, **95.55% Functions**, **77.99% Branches**
- **Frontend (`Vitest` + `React Testing Library`)**: **1 test file passed, 5 / 5 tests passed**
  - `tests/App.test.tsx` — 5 passed (Light/Dark theme toggle, login & event listing, disabled buttons for sold-out and started events, search + booking modal + My Bookings cancellation, Admin registration & card/Studio CRUD + add-seats)
- **TypeScript & Build Checks**: `backend` (`tsc --noEmit` with strict unused checks) and `frontend` (`tsc --noEmit` & `vite build`) pass with zero errors.

---

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini)**: Used inside the workspace IDE as an interactive coding, testing, and architecture assistant throughout the project.

### How AI Was Used
1. **Database & Concurrency Design**: Brainstormed and drafted the Supabase PostgreSQL schema (`users`, `events`, `bookings`) along with `PL/pgSQL` transactional RPC functions (`book_event_tickets`, `cancel_event_booking`, `add_event_seats`) using `FOR UPDATE` row locks so seat inventory cannot be oversold concurrently.
2. **TDD Scaffolding (Red-Green-Refactor)**: Generated initial failing Vitest + Supertest specs for Auth, Events, Bookings, and Supabase repository adapters before writing the corresponding Express services, controllers, and repository classes.
3. **Frontend Component Implementation**: Assisted in building the modular React + Tailwind CSS components (`AuthScreen`, `EventFilters`, `EventCard`, `BookingModal`, `MyBookingsPage`, `AdminStudio`) and React Testing Library tests.
4. **Debugging & Verification**: Helped diagnose Windows PowerShell execution policy handling (`npm.cmd`), `@types/express` v5 `req.params` typing, Node 26 `jsdom` `localStorage` test setup, and headless Chrome CDP screenshot capture.

### Reflection on Workflow Impact
Using an AI coding partner noticeably accelerated boilerplate generation (Express wiring, Tailwind card layouts, and SQL RPC scaffolding) while allowing more focus on domain invariants, clean Dependency Inversion boundaries (`IUserRepository`, `IEventRepository`, `IBookingRepository`), and edge-case testing (e.g., preventing double-cancellation, blocking past-event bookings, and rejecting non-integer ticket counts without mutating seat counts). Every generated test, SQL constraint, and UI state was manually verified via automated test runs and live browser screenshots.

---

## Git & Assessment Submission Notes

To finalize version control and generate a Git bundle for submission:

```bash
git config user.name "Your Full Name"
git config user.email "your-email@example.com"
git add .
git commit -m "feat: complete StagePass Event Ticket Booking System with Supabase"
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```
