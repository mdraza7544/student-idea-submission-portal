# Student Idea Submission Portal — Development Plan

> **Stack**: React 18 + TypeScript · Vite · Tailwind CSS · Supabase (Auth + DB + Storage + Realtime)

---

## Table of Contents

1. [Overview](#overview)
2. [Phase Breakdown](#phase-breakdown)
   - [Phase 1 — Foundation & Auth](#phase-1--foundation--auth-week-1)
   - [Phase 2 — Ideas & Global Feed](#phase-2--ideas--global-feed-week-2)
   - [Phase 3 — Groups & Collaboration](#phase-3--groups--collaboration-week-3)
   - [Phase 4 — Asset Uploads](#phase-4--asset-uploads-supabase-storage-week-3-4)
   - [Phase 5 — Notifications & Admin Panel](#phase-5--notifications-admin-panel--qa-week-4)
   - [Phase 6 — Multi-Department Architecture](#phase-6--multi-department-architecture-week-5)
   - [Phase 7 — Hierarchical Admin & Archive](#phase-7--hierarchical-admin-workflows--project-archive-week-6)
   - [Phase 8 — College Profile & Branding](#phase-8--college-profile-integration--branding-week-6)
   - [Phase 9 — Faculty Workspace](#phase-9--faculty-workspace--account-management-week-7-8)
   - [Phase 10 — Auth Hardening](#phase-10--auth-hardening--stability-fixes-week-8)
   - [Phase 11 — Project Restructuring](#phase-11--project-restructuring-week-8)
3. [Full File Structure](#full-file-structure)
4. [Database & Migrations](#database--migrations)
5. [Supabase RLS Strategy](#supabase-rls-strategy)
6. [Supabase Storage Integration Plan](#supabase-storage-integration-plan)
7. [Environment Setup](#environment-setup)
8. [Design System Tokens](#design-system-tokens)
9. [Architectural Decisions](#architectural-decisions)

---

## Overview

A portal where students can submit, discuss, and collaborate on ideas — organised around groups. Key entities are **Users (profiles)**, **Ideas** (with tags), **Groups**, **Messages**, and **Assets** (file attachments stored on Supabase Storage).

### UI Reference — Key Design Decisions

Based on the provided UI reference, the following decisions are adopted:

| Reference Element                                                                                                                    | Decision                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Dark left sidebar with labelled nav items                                                                                            | Implement `Sidebar.tsx` as a fixed dark sidebar; active item highlighted               |
| Dashboard shows **Global Feed**, **Groups chip list**, **Asset Section**, **Mini Messenger**, **Notification panel** all on one page | Dashboard is a composed page of widgets, not just a blank shell                        |
| Idea cards show `#hashtag` topic chips                                                                                               | Add `tags` to ideas — stored as a `text[]` column                                      |
| Global Feed is a distinct nav item                                                                                                   | Add `GlobalFeedPage.tsx` as a dedicated route separate from Dashboard                  |
| Search bar scoped to ideas                                                                                                           | Add client-side + server-side search via Supabase `ilike` on title/tags                |
| Mini Messenger appears as a floating widget on Dashboard                                                                             | Messenger widget is a **dashboard component**, full thread view is a separate page     |
| Notification System panel with "View More"                                                                                           | In-app notification panel (Supabase Realtime), not just toast-only                     |
| Admin Panel nav item marked "accessible based on role"                                                                               | Role-gated `AdminPage.tsx`; only users with `role = 'admin'` in profiles see this link |
| Asset section shows file-type groupings (Project Files, Documents)                                                                   | Assets table has a `category` field; UI groups by category                             |

---

## Phase Breakdown

### Phase 1 — Foundation & Auth _(Week 1)_

**Goal**: Project scaffolding, Supabase wired up, auth working end-to-end.

| Task                          | Status | Details                                                                                                           |
| ----------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------- |
| Scaffold Vite + React 18 + TS | ✅      | `npx create-vite@latest` with `react-ts` template                                                                 |
| Install core deps             | ✅      | Tailwind CSS v3, Supabase JS v2, React Hook Form, Zod, Lucide React, React Router v6, clsx, tailwind-merge        |
| Supabase client singleton     | ✅      | `src/lib/supabase.ts` — throws early if env vars missing                                                          |
| TypeScript interfaces         | ✅      | `src/types/index.ts` — all DB entities mirrored                                                                   |
| Auth pages                    | ✅      | Sign In / Create Account (tabbed), Forgot Password, Reset Password                                                |
| AuthContext                   | ✅      | Session bootstrap, `onAuthStateChange`, profile fetch, `isAdmin`, `isMember`                                      |
| Protected routes              | ✅      | `ProtectedRoute` + `AdminRoute` (React Router Outlet pattern)                                                     |
| Sidebar layout                | ✅      | Dark fixed `Sidebar.tsx` — member-gated links, admin-only panel link, initials avatar                             |
| Top navbar                    | ✅      | `Navbar.tsx` — notification bell, welcome message + avatar, sign-out                                              |
| Dashboard shell               | ✅      | `DashboardPage.tsx` — personalised welcome, membership notice, 4 quick-action cards, skeleton feed                |
| Design system                 | ✅      | `index.css` — Google Fonts, Tailwind tokens, component classes (`.nav-item`, `.form-input`, `.btn-primary`, etc.) |
| Router                        | ✅      | `App.tsx` — all Phase 2+ routes registered as placeholders                                                        |
| Spec docs                     | ✅      | `docs/specs/SPEC-AUTH.md`, `docs/specs/SPEC-LAYOUT.md`                                                            |

---

### Phase 2 — Ideas & Global Feed _(Week 2)_

**Goal**: Full CRUD for ideas with tags; Global Feed page; search.

| Task                   | Status | Details                                                                                                          |
| ---------------------- | ------ | ---------------------------------------------------------------------------------------------------------------- |
| Global Feed page       | ✅      | Dedicated `/feed` route — paginated idea cards sorted by `created_at desc`; only published ideas                 |
| Idea card component    | ✅      | Shows title, truncated description, **tag chips** (e.g. `#Web3` `#AI`), Author, Group, Created date              |
| Submit idea form       | ✅      | React Hook Form + Zod; fields: title, description, content, **tags** (multi-select chip input), group (optional) |
| Tags storage           | ✅      | `tags text[]` column on `ideas`; GIN index for fast array queries                                                |
| Draft / Publish toggle | ✅      | `status` column; authors save drafts, publish when ready                                                         |
| Idea detail page       | ✅      | Full content, author info, tag chips, linked group badge                                                         |
| My Ideas page          | ✅      | Filter by `author_id = auth.uid()`; shows drafts + published                                                     |
| Search                 | ✅      | Search bar on Global Feed — Supabase `ilike` on `title` + GIN index query on `tags`                              |
| RLS policies           | ✅      | Authors own their ideas; published ideas readable by all authenticated users                                     |

**Acceptance criteria**: A logged-in student can create an idea with tags, publish it, and it appears on the Global Feed. Search filters results in real time.

---

### Phase 3 — Groups & Collaboration _(Week 3)_

**Goal**: Groups with membership, roles, and a mini messenger on the dashboard.

| Task                      | Status | Details                                                                                                                                     |
| ------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Create / browse groups    | ✅      | Group list page; group chips shown on Dashboard; create form                                                                                |
| Join / leave group        | ✅      | `group_members` insert/delete, role assignment                                                                                              |
| Group detail page         | ✅      | Members list, shared assets, group ideas                                                                                                    |
| Link ideas to groups      | ✅      | Optional `group_id` FK on `ideas`; group badge on idea cards                                                                                |
| Mini Messenger widget     | ✅      | Floating widget on Dashboard — shows last conversation + real-time incoming message preview (Supabase Realtime); opens full thread on click |
| Full Messages page        | ✅      | `/messages` route — conversation list sidebar + full chat thread; Supabase Realtime subscription                                            |

**Acceptance criteria**: Users can create/join groups. Dashboard shows group chips. Mini Messenger widget shows live incoming messages without navigating away.

---

### Phase 4 — Asset Uploads (Supabase Storage) _(Week 3-4)_

**Goal**: File attachments stored on Supabase native Storage buckets, metadata in Supabase, grouped by category.

| Task                        | Status | Details                                                                                                                   |
| --------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------- |
| Storage client setup        | ✅      | `src/lib/storage.ts` using Supabase standard client API                                                                   |
| File picker component       | ✅      | Drag-and-drop + browse; shows progress bar; Upload button per row                                                         |
| Asset record creation       | ✅      | After successful upload, insert row into `assets` table with `category` field                                             |
| Asset category field        | ✅      | `category text` on `assets` — values like `'project_files'`, `'documents'`, `'other'`; drives UI grouping                 |
| Asset section on Dashboard  | ✅      | Dashboard widget shows recent assets grouped by category (Project Files, Documents) with inline Upload / Download buttons |
| Full Assets page            | ✅      | `/assets` route — full asset gallery; filter by group, category, uploader                                                 |
| File type validation        | ✅      | Zod schema + MIME type whitelist                                                                                          |

> **Security Note**: Upload operations are secured via Supabase Storage policies, requiring authenticated JWT verification.

---

### Phase 5 — Notifications, Admin Panel & QA _(Week 4)_

**Goal**: In-app notification panel, role-gated admin panel, polish, and final QA.

| Task                        | Status | Details                                                                                                                                                                                                  |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In-app Notification panel   | ✅      | Bell icon in navbar opens a dropdown panel — lists recent events (new idea, new message, group join); "View More" navigates to `/notifications`; powered by Supabase Realtime on a `notifications` table |
| Toast system                | ✅      | `NotificationContext` — transient success / error / info toasts (separate from the notification panel)                                                                                                   |
| Admin Panel page            | ✅      | `/admin` route; only visible in sidebar for HODs (`role = 'hod'`); shows: member list, idea moderation table, manual role override                                                                       |
| Loading skeletons           | ✅      | Skeleton cards while data fetches                                                                                                                                                                        |
| Empty states                | ✅      | Friendly illustrations for no-data views                                                                                                                                                                 |
| Responsive layout           | ✅      | Mobile-first Tailwind breakpoints                                                                                                                                                                        |
| Form error UX               | ✅      | Inline validation messages via Zod + RHF                                                                                                                                                                 |
| Accessibility               | ✅      | `aria-*` labels, keyboard navigation, focus rings                                                                                                                                                        |
| End-to-end smoke test       | ✅      | Manual walkthrough of all user flows                                                                                                                                                                     |

---

### Phase 6 — Multi-Department Architecture _(Week 5)_

**Goal**: Full tenant isolation by department, introducing HOD and Super Admin roles.

| Task                        | Status | Details                                                                                                                                                                                                  |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `departments` table         | ✅      | Create table with 28 seed departments; add `department_id` FK to `profiles` and `groups`                                                                                                                 |
| RLS Isolation               | ✅      | Update all RLS policies (ideas, groups, messages, assets) to strictly filter by the user's `department_id`                                                                                               |
| Role Expansion              | ✅      | Expand `role` to `super_admin`, `hod`, and `member`; update AuthContext to expose `isHod` and `isSuperAdmin`                                                                                             |
| Department Selection Flow   | ✅      | Add department dropdown to `AuthPage.tsx` sign-up form; inject into `raw_user_meta_data` for the `handle_new_user` trigger                                                                               |
| Super Admin Console         | ✅      | Create `SuperAdminPage.tsx` under `/super-admin` route; allows global overview and promotion of users to HOD                                                                                             |
| Department Admin Scope      | ✅      | Scope `AdminPage.tsx` to only manage data within the HOD's own department                                                                                                                                |

---

### Phase 7 — Hierarchical Admin Workflows & Project Archive _(Week 6)_

**Goal**: Project completion lifecycle, university-wide sharing, archived message audit, audit logging, and role history tracking.

| Task                        | Status | Details                                                                                                                                                                                                  |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL Migration `009`         | ✅      | Extend `idea_status` + add `groups.status` + create `shared_projects`, `archived_messages`, `audit_logs`, `role_history` tables with full RLS                                                           |
| TypeScript Interfaces       | ✅      | Add `SharedProject`, `ArchivedMessage`, `AuditLog`, `RoleHistory`, `GroupStatus`, `AuditAction` types                                                                                                    |
| Service Layer               | ✅      | `projectCompletion.service.ts`, `archive.service.ts`, `roleManagement.service.ts` with audit trail integration                                                                                          |
| Group Completion Flow       | ✅      | "Mark as Completed" button on GroupDetailPage for group admins and HODs; completion banner; disabled join/leave                                                                                           |
| Super Admin Overhaul        | ✅      | 5-tab interface: Departments, Users (promote/demote with audit), Completed Projects (review & share), Shared Archive, Audit Log                                                                          |
| Archive Pages               | ✅      | `ArchivePage.tsx` (filterable card grid) + `ArchiveDetailPage.tsx` (timeline, team, ideas, assets, archived messages)                                                                                    |
| Sidebar & Routing           | ✅      | Archive nav item + `/archive` and `/archive/:id` routes                                                                                                                                                  |
| Documentation               | ✅      | `SPEC-PROJECT-COMPLETION.md`, `SPEC-ARCHIVE.md`, `SPEC-AUDIT.md`                                                                                                                                        |

---

### Phase 8 — College Profile Integration & Branding _(Week 6)_

**Goal**: Extend profile schema with student metadata (USN, batch, semester, mobile), update user synchronization trigger, and integrate college branding across UI pages.

| Task                        | Status | Details                                                                                                                                                                                                  |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL Migration `011`         | ✅      | Extend `profiles` table with student academic/contact fields and update `handle_new_user` trigger with default settings for Sir MVIT and VTU.                                                            |
| HTML Browser Title          | ✅      | Set standard institutional page title `Sir MVIT - Student Idea Submission Portal` in `index.html`.                                                                                                       |
| Sidebar Branding            | ✅      | Update Sidebar brand header from `Portal App` to `Sir MVIT` and subtitle to `Idea Submission Portal`.                                                                                                    |
| Campus Details Widget       | ✅      | Add detailed `Campus Information` card to `DashboardPage.tsx` with address, contacts, website link, and NAAC/NBA accreditations.                                                                         |
| Profile Academic Tab        | ✅      | Add `Academic & Institutional Details` section to `ProfilePage.tsx` "About Profile" tab to display student USN, Course Year, Semester, Batch, Mobile Number, College, and University.                   |
| Documentation               | ✅      | Create `SPEC-COLLEGE-PROFILE.md` specification file.                                                                                                                                                     |

---

### Phase 9 — Faculty Workspace & Account Management _(Week 7-8)_

**Goal**: Introduce the `faculty` role, group messaging, faculty-specific approval workflows, a dedicated `faculty_profiles` table, and HOD/Super Admin RPC functions for manual account creation.

| Task                        | Status | Details                                                                                                                                                                                                  |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL Migration `012`         | ✅      | Add `group_id` to messages for group chat; make `receiver_id` nullable; add `check_message_target` constraint for DM vs group exclusivity.                                                              |
| SQL Migration `013`         | ✅      | Add `faculty` to role CHECK; extend `ideas` with `faculty_id`, `type`, `remarks`; expand `ideas_status_check` with multi-tier approval flow (pending_faculty → hod → principal).                        |
| SQL Migration `014`         | ✅      | Create `create_faculty_user()` SECURITY DEFINER RPC for HODs to manually create faculty accounts with audit trail.                                                                                       |
| SQL Migration `015`         | ✅      | Create `create_hod_user()` SECURITY DEFINER RPC allowing Super Admins and HODs to create HOD accounts with department scoping.                                                                           |
| SQL Migration `016`         | ✅      | Create dedicated `faculty_profiles` table (designation, employee_id); update `create_faculty_user` to populate both `profiles` and `faculty_profiles`.                                                    |
| SQL Migration `017`         | ✅      | Add `email` and `temporary_password` columns to `faculty_profiles`; update RPC to store credentials for HOD reference.                                                                                   |
| SQL Migration `018`         | ✅      | Rename `faculty` table → `faculty_profiles` to fix PostgREST schema cache collision; rebuild all RPC functions against renamed table.                                                                    |
| Faculty Dashboard           | ✅      | Create `FacultyDashboardPage.tsx` under `/faculty` route with `FacultyRoute` guard; multi-tab workspace for faculty-specific workflows.                                                                  |
| Faculty Route Guard         | ✅      | Add `FacultyRoute` to `ProtectedRoute.tsx` to restrict `/faculty` access to users with `role = 'faculty'`.                                                                                               |
| Documentation               | ✅      | Specs: `SPEC-GROUPS.md`, `SPEC-IDEAS.md`, `SPEC-ASSETS.md`, `SPEC-PHASE5.md`, `SPEC-MULTI-DEPARTMENT.md`                                                                                                |

---

### Phase 10 — Auth Hardening & Stability Fixes _(Week 8)_

**Goal**: Fix authentication issues for manually-created users (faculty/HOD) and harden all RPC functions against Supabase GoTrue edge cases.

| Task                        | Status | Details                                                                                                                                                                                                  |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL Migration `019`         | ✅      | Backfill missing `auth.identities` rows for SQL-created users; update both `create_faculty_user` and `create_hod_user` RPCs to insert identity records (critical for sign-in).                           |
| SQL Migration `020`         | ✅      | Fix NULL token crash: backfill `confirmation_token`, `recovery_token`, `email_change_token_new`, `email_change` to empty strings; harden all RPCs to explicitly insert empty-string tokens.              |
| Auth Testing                | ✅      | Verified faculty and HOD accounts created via RPC can sign in successfully after identity and token fixes.                                                                                                |

---

### Phase 11 — Project Restructuring _(Week 8)_

**Goal**: Reorganize the repository for industry-standard maintainability, clean root clutter, and professionalize documentation.

| Task                        | Status | Details                                                                                                                                                                                                  |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Directory Reorganization    | ✅      | Move `migrations/` → `database/migrations/`; move loose test scripts → `scripts/tests/`; move `sirmvit.html` → `docs/reference/`                                                                        |
| Build Artifact Cleanup      | ✅      | Remove tracked `dist/` directory; ensure `.gitignore` excludes it                                                                                                                                        |
| `.gitignore` Overhaul       | ✅      | Expand from 25 → 68 lines: `.env`, OS files, coverage, cache, editor configs                                                                                                                            |
| Package Metadata            | ✅      | Rename to `student-idea-submission-portal`, bump to v1.0.0, add description/author/license/keywords/engines                                                                                             |
| Documentation               | ✅      | Complete `README.md` rewrite; create `CONTRIBUTING.md` and `LICENSE` (MIT)                                                                                                                               |

---

## Full File Structure

> Legend: ✅ = created · ○ = planned

```text
/
├── database/                          <- SQL scripts for Supabase
│   └── migrations/
│       ├── 001_initial_schema.sql     Core tables + triggers
│       ├── 002_rls_policies.sql       RLS policies
│       ├── 003_realtime.sql           Realtime on messages
│       ├── 004_seed_data.sql          Dev seed data (placeholder-safe)
│       ├── 005_ui_additions.sql       Notifications table + RLS + triggers
│       ├── 006_storage_setup.sql      Storage bucket creation and policies
│       ├── 008_multi_department.sql   Multi-department schema & RLS
│       ├── 009_project_completion_archive.sql  Project archiving/sharing
│       ├── 010_super_admin_features.sql  Super admin query helpers
│       ├── 011_profile_fields.sql     Student metadata & trigger update
│       ├── 012_group_messaging.sql    Group chat + DM constraint
│       ├── 013_faculty_workflows.sql  Faculty role + approval statuses
│       ├── 014_create_faculty_rpc.sql Faculty creation RPC
│       ├── 015_hod_create_hod.sql     HOD creation RPC
│       ├── 016_faculty_table_integration.sql  faculty_profiles table
│       ├── 017_faculty_credentials.sql  Faculty credential storage
│       ├── 018_fix_faculty_table_name.sql  PostgREST schema fix
│       ├── 019_fix_auth_identities.sql  Auth identity backfill
│       └── 020_fix_auth_users_null_tokens.sql  GoTrue token fix
│
├── docs/
│   ├── DEVELOPMENT_PLAN.md            This file
│   ├── implementation.md              Technical architecture guide
│   ├── specs/                         Per-feature spec documents
│   │   ├── SPEC-AUTH.md               Auth flows, AuthContext API, Zod schemas
│   │   ├── SPEC-LAYOUT.md             Sidebar/Navbar design tokens, responsive
│   │   ├── SPEC-IDEAS.md              Idea CRUD, tags, search
│   │   ├── SPEC-GROUPS.md             Group lifecycle, membership
│   │   ├── SPEC-ASSETS.md             File uploads, categories
│   │   ├── SPEC-PHASE5.md             Notifications & admin
│   │   ├── SPEC-MULTI-DEPARTMENT.md   28-department tenant isolation
│   │   ├── SPEC-PROJECT-COMPLETION.md Project completion lifecycle
│   │   ├── SPEC-ARCHIVE.md            University-wide archive
│   │   ├── SPEC-AUDIT.md              Audit logging & role history
│   │   ├── SPEC-COLLEGE-PROFILE.md    College branding & academic details
│   │   └── architecture_design.md     System architecture overview
│   └── reference/                     External reference material
│       └── sirmvit.html               College website reference (design ref)
│
├── scripts/                           Development & testing scripts
│   ├── tests/
│   │   ├── test-all-phases.js         Phase 1–5 DB table verification
│   │   ├── test-query.js              Profile fetch test
│   │   └── test-signin.js             Auth sign-in test
│   └── migrations/
│       └── apply-migration-005.js     Migration runner helper
│
├── src/
│   ├── assets/                        ✅ Static images / SVGs
│   │   ├── campus-bg.jpg              ✅ Campus background photo
│   │   ├── hero.png                   ✅ Hero illustration
│   │   ├── sirmvit-logo.jpg           ✅ College logo (JPG)
│   │   ├── sirmvit-logo.png           ✅ College logo (PNG)
│   │   └── sirmvit-logo.svg           ✅ College logo (SVG)
│   │
│   ├── components/
│   │   ├── assets/
│   │   │   └── FileUploader.tsx       ✅ Drag-and-drop file upload
│   │   ├── ideas/
│   │   │   └── IdeaCard.tsx           ✅ Idea card with tags, author, group
│   │   ├── layout/
│   │   │   ├── AppLayout.tsx          ✅ Sidebar + Navbar + main content composer
│   │   │   ├── Navbar.tsx             ✅ Bell icon + welcome message + avatar
│   │   │   ├── Sidebar.tsx            ✅ Dark sidebar; Sir MVIT branding; role gating
│   │   │   └── ProtectedRoute.tsx     ✅ ProtectedRoute + AdminRoute + SuperAdminRoute + FacultyRoute
│   │   └── notifications/
│   │       └── NotificationPanel.tsx  ✅ Dropdown notification list
│   │
│   ├── contexts/
│   │   ├── AuthContext.tsx            ✅ Session state + profile + isAdmin + isHod + isSuperAdmin
│   │   └── NotificationContext.tsx    ✅ Toast queue + Realtime alerts
│   │
│   ├── lib/
│   │   ├── supabase.ts               ✅ Supabase client singleton
│   │   ├── storage.ts                 ✅ Supabase Storage upload/download helpers
│   │   └── utils.ts                   ✅ Date formatting (formatDistanceToNow)
│   │
│   ├── pages/
│   │   ├── AuthPage.tsx               ✅ Sign In / Create Account tabs with department selection
│   │   ├── ForgotPasswordPage.tsx     ✅ Email input, anti-enumeration
│   │   ├── ResetPasswordPage.tsx      ✅ New password + confirm, auto-redirect
│   │   ├── DashboardPage.tsx          ✅ Welcome, quick-actions, campus info, skeleton feed
│   │   ├── GlobalFeedPage.tsx         ✅ Paginated published ideas with search
│   │   ├── IdeaDetailPage.tsx         ✅ Full content, author info, tag chips
│   │   ├── SubmitIdeaPage.tsx         ✅ React Hook Form + Zod idea submission
│   │   ├── MyIdeasPage.tsx            ✅ Author's drafts + published ideas
│   │   ├── GroupsPage.tsx             ✅ Group list with create/join
│   │   ├── GroupDetailPage.tsx        ✅ Members, assets, ideas, completion flow
│   │   ├── MessagesPage.tsx           ✅ Conversation list + chat thread (Realtime)
│   │   ├── AssetsPage.tsx             ✅ Asset gallery with category filters
│   │   ├── ProfilePage.tsx            ✅ Multi-tab profile with academic details
│   │   ├── NotificationsPage.tsx      ✅ Full notification history
│   │   ├── AdminPage.tsx              ✅ HOD-scoped department admin panel
│   │   ├── SuperAdminPage.tsx         ✅ 5-tab global admin console
│   │   ├── FacultyDashboardPage.tsx   ✅ Faculty workspace with multi-tab layout
│   │   ├── ArchivePage.tsx            ✅ Filterable shared project card grid
│   │   └── ArchiveDetailPage.tsx      ✅ Timeline, team, ideas, assets, archived messages
│   │
│   ├── services/
│   │   ├── archive.service.ts         ✅ Shared project retrieval & filtering
│   │   ├── projectCompletion.service.ts ✅ Group completion lifecycle
│   │   └── roleManagement.service.ts  ✅ Role promotion/demotion with audit trail
│   │
│   ├── types/
│   │   └── index.ts                   ✅ All DB entity TS interfaces
│   │
│   ├── utils/
│   │   └── cn.ts                      ✅ clsx + tailwind-merge helper
│   │
│   ├── App.tsx                        ✅ Router with all routes (member/faculty/admin/super-admin)
│   ├── App.css                        ✅ App-level component styles
│   ├── main.tsx                       ✅ React 18 entry point
│   └── index.css                      ✅ Google Fonts, Tailwind tokens, component classes
│
├── public/
│   ├── favicon.svg                    ✅ Custom favicon
│   └── icons.svg                      ✅ Icon sprite sheet
│
├── .env.example                       Environment template (documented)
├── .env                               (gitignored)
├── .gitignore                         Comprehensive exclusion rules
├── CONTRIBUTING.md                    Developer guidelines
├── LICENSE                            MIT License
├── README.md                          Project documentation
├── eslint.config.js                   ESLint flat config
├── index.html                         Vite HTML entry (Sir MVIT branded title)
├── package.json                       Dependencies & metadata (v1.0.0)
├── postcss.config.js                  PostCSS configuration
├── tailwind.config.js                 Tailwind CSS configuration
├── tsconfig.json                      TypeScript base config
├── tsconfig.app.json                  App-specific TS config
├── tsconfig.node.json                 Node-specific TS config
└── vite.config.ts                     Vite build configuration
```

---

## Database & Migrations

All scripts live in `database/migrations/`. Run them **in order** against your Supabase project via the SQL Editor or Supabase CLI (`supabase db push`).

| #   | File                                   | What It Does                                                                                                                                                                                                                                                                       |
| --- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `001_initial_schema.sql`               | Creates all core tables: `profiles` (with `role` CHECK), `ideas` (with `tags text[]` + `group_id` FK + GIN index), `groups` (with `is_public` boolean), `group_members`, `messages`, `assets` (with `category`). Defines enums. Creates `handle_new_user`, `set_updated_at` triggers. |
| 2   | `002_rls_policies.sql`                 | Enables RLS on all tables from `001`. Full policies for profiles, ideas, groups, group_members, messages, assets.                                                                                                                                                                  |
| 3   | `003_realtime.sql`                     | Adds `messages` to `supabase_realtime` publication.                                                                                                                                                                                                                               |
| 4   | `004_seed_data.sql`                    | Optional dev seed data. Requires two real auth users — replace `ALICE_USER_ID` / `BOB_USER_ID` placeholders before running.                                                                                                                                                       |
| 5   | `005_ui_additions.sql`                 | Creates `notifications` table + `notification_type` enum. Enables RLS on notifications. Adds `notifications` to Realtime publication. Creates `notify_user()` helper. Creates `on_idea_published` + `on_new_message` triggers. Adds `assets.category` CHECK constraint.            |
| 6   | `006_storage_setup.sql`                | Initializes standard Storage configuration for file uploads.                                                                                                                                                                                                                       |
| 8   | `008_multi_department.sql`             | Sets up 28 default departments and establishes multi-tenant RLS policies for strict data isolation by department.                                                                                                                                                                   |
| 9   | `009_project_completion_archive.sql`   | Extends group and idea statuses to support archiving and sharing, and sets up system logging (shared_projects, archived_messages, audit_logs, role_history).                                                                                                                        |
| 10  | `010_super_admin_features.sql`         | Enables Super Admin views, manual HOD creation, and specific query functions for university-wide archive and global feed.                                                                                                                                                           |
| 11  | `011_profile_fields.sql`               | Extends student metadata schema (first_name, middle_name, last_name, usn, semester, batch, course_year, mobile_number, college_name, university) and updates user synchronization trigger.                                                                                          |
| 12  | `012_group_messaging.sql`              | Adds `group_id` FK to `messages`; makes `receiver_id` nullable; adds `check_message_target` constraint ensuring a message is either a DM or a group message (not both).                                                                                                            |
| 13  | `013_faculty_workflows.sql`            | Adds `faculty` to profiles role CHECK; extends `ideas` with `faculty_id`, `type`, and `remarks JSONB`; expands idea status to multi-tier approval flow (`pending_faculty` → `hod_approved` → `principal_approved`).                                                                 |
| 14  | `014_create_faculty_rpc.sql`           | Creates `create_faculty_user()` SECURITY DEFINER RPC — HODs can manually create faculty accounts with input validation, username uniqueness, and full audit trail.                                                                                                                  |
| 15  | `015_hod_create_hod.sql`               | Creates `create_hod_user()` SECURITY DEFINER RPC — Super Admins and HODs can create HOD accounts with department scoping and audit trail.                                                                                                                                          |
| 16  | `016_faculty_table_integration.sql`    | Creates dedicated `faculty_profiles` table (designation, employee_id) with RLS; updates `create_faculty_user` to populate both `profiles` and `faculty_profiles`.                                                                                                                   |
| 17  | `017_faculty_credentials.sql`          | Adds `email` and `temporary_password` columns to `faculty_profiles`; updates RPC to store plaintext credentials for HOD reference; adds PostgREST schema reload notification.                                                                                                      |
| 18  | `018_fix_faculty_table_name.sql`       | Renames `faculty` → `faculty_profiles` to fix PostgREST relation/function name collision; rebuilds all RPC functions against the renamed table.                                                                                                                                    |
| 19  | `019_fix_auth_identities.sql`          | Backfills missing `auth.identities` rows for SQL-created users; updates both `create_faculty_user` and `create_hod_user` to insert identity records (critical for GoTrue sign-in).                                                                                                  |
| 20  | `020_fix_auth_users_null_tokens.sql`   | Fixes NULL token crash: backfills `confirmation_token`, `recovery_token`, `email_change_token_new`, `email_change` to empty strings; hardens all RPCs to explicitly insert empty-string tokens for GoTrue compatibility.                                                            |

### Migration Dependency Rules

> Follow these rules to avoid runtime errors in Supabase.

| Rule                                                                                                     | Why                                                                                |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| RLS `enable` + policies must be in the **same file** where the table is `CREATE TABLE`'d, or later       | Supabase errors if you `alter table X enable row level security` before `X` exists |
| `alter publication supabase_realtime add table X` must be in the same file as `CREATE TABLE X`, or later | Table must exist before being added to a publication                               |
| Policy expressions may only reference **columns that exist at migration time**                           | Supabase validates policy `USING`/`WITH CHECK` expressions at `CREATE POLICY` time |
| Use `text` variables + placeholder guard in seed data; never `uuid := 'placeholder'`                     | PostgreSQL casts uuid variables **at declaration**, before the block even starts   |
| `NOT NULL` + `ON DELETE SET NULL` on the same column is a fatal contradiction                            | Remove `NOT NULL` if the FK can become null, or use `ON DELETE RESTRICT`/`CASCADE` |
| Manually-inserted `auth.users` rows MUST also insert into `auth.identities`                              | GoTrue requires an identity record with `provider = 'email'` for sign-in to work  |
| Token columns (`confirmation_token`, `recovery_token`, etc.) must be `''` not `NULL`                     | GoTrue crashes on NULL tokens during password operations                           |

---

## Supabase RLS Strategy

> **Core strategy**: All tables secured with row-level security. Read access scoped to authenticated users; write access scoped to record owners or group admins.

| Table              | Read                                           | Insert                                   | Update               | Delete           |
| ------------------ | ---------------------------------------------- | ---------------------------------------- | -------------------- | ---------------- |
| `profiles`         | Any authenticated user                         | Trigger only (no direct insert)          | Own row only         | Not allowed      |
| `ideas`            | Published → authenticated; Draft → author only | Authenticated user                       | Author only          | Author only      |
| `groups`           | Authenticated (public or joined)               | Authenticated user                       | Group admin only     | Group admin only |
| `group_members`    | Group members                                  | Authenticated user (self-join to public) | Group admin only     | Self or admin    |
| `messages`         | Sender or receiver; group members for group msgs | Authenticated user (sender = uid)      | Receiver (mark read) | Sender only      |
| `assets`           | Uploader or group member                       | Authenticated user                       | Uploader only        | Uploader only    |
| `notifications`    | Own rows only                                  | Authenticated (via triggers/functions)   | Own rows (mark read) | Own rows         |
| `faculty_profiles` | Any authenticated user                         | RPC only (`create_faculty_user`)         | N/A (via RPC)        | Cascade on profile delete |
| `shared_projects`  | Super Admin; members of source department      | Super Admin (via sharing workflow)       | Super Admin          | Super Admin      |
| `audit_logs`       | Super Admin; HOD (own department)               | System (triggers/functions)             | Not allowed          | Not allowed      |
| `role_history`     | Super Admin; HOD (own department)               | System (triggers/functions)             | Not allowed          | Not allowed      |

---

## Supabase Storage Integration Plan

1. **Create Bucket** — Create a storage bucket named `assets` in your Supabase Dashboard under Storage.
2. **Access Control** — Configure RLS policies so only authenticated users can upload; only uploaders/group members can read.
3. **Upload Flow**:
   - Frontend uploads binary files directly to the `assets` bucket via `StorageService` (`src/lib/storage.ts`).
   - On upload success → insert the generated public retrieval URL into the `assets` database table.
4. **Folder convention**: `uploads/{uuid}-{filename}`.

---

## Environment Setup

Copy `.env.example` to `.env` and fill in values (see `.env.example` for detailed documentation):

```env
# Supabase Configuration
# Find these in: Supabase Dashboard → Settings → API
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
```

---

## Design System Tokens

> The UI uses a **dark sidebar + light main content** layout. Tokens below reflect that split.

| Token          | Value                                   | Notes                     |
| -------------- | --------------------------------------- | ------------------------- |
| Sidebar BG     | Slate-900 `#0F172A`                     | Dark fixed sidebar        |
| Sidebar Active | Indigo-600 `#4F46E5`                    | Active nav item highlight |
| Sidebar Text   | Slate-300 `#CBD5E1`                     | Inactive nav items        |
| Main Surface   | White `#FFFFFF`                         | Main content area         |
| Surface Muted  | Slate-50 `#F8FAFC`                      | Card / widget backgrounds |
| Border         | Slate-200 `#E2E8F0`                     | Card borders, dividers    |
| Primary        | Indigo-600 `#4F46E5`                    | Buttons, active states    |
| Primary Hover  | Indigo-700 `#4338CA`                    | Hover                     |
| Tag Chip BG    | Indigo-100 `#E0E7FF`                    | Idea tag chips            |
| Tag Chip Text  | Indigo-700 `#4338CA`                    | Idea tag chip labels      |
| Text Primary   | Slate-900 `#0F172A`                     | Body text                 |
| Text Muted     | Slate-500 `#64748B`                     | Secondary text            |
| Radius         | `rounded-md` (6px) / `rounded-lg` (8px) | Cards use lg              |
| Transition     | `duration-150 ease-in-out`              | All interactive elements  |

---

## Architectural Decisions

All key decisions have been finalised and locked in. These guide the development phases.

### Core Architecture & Technical Decisions

- [x] **1. Secure Native Storage Integration**
  - _Decision_: **Supabase Storage bucket `assets`**.
  - _Details_: Files are uploaded directly to Supabase Storage. Security is handled natively via Supabase Storage RLS policies.

- [x] **2. Single-Group Relationship for Ideas**
  - _Decision_: **Optional Single Group Foreign Key (`ideas.group_id` as nullable FK)**.
  - _Details_: An idea either belongs to exactly one group or stands independently as a personal public/draft idea.

- [x] **3. Group Discovery Model**
  - _Decision_: **Hybrid (`is_public` boolean on `groups`)**.
  - _Details_: Public groups are open to self-join by any authenticated user. Private groups are hidden and require an admin to insert into `group_members`.

- [x] **4. Real-time Subscription Boundaries**
  - _Decision_: **Messages and Notifications only**.
  - _Details_: Feeds use pull-to-refresh to keep DB load low. Real-time WebSockets are reserved for private chat and system notifications.

- [x] **5. Shared Group Asset Permissions**
  - _Decision_: **Collaborative write, Administrative manage**.
  - _Details_: All group members can upload files. Only the uploader or group admins can delete files.

### Product & Access Decisions

- [x] **6. Core Feature Gating**
  - _Decision_: **Authenticated Actions**.
  - _Details_: Creating groups, submitting ideas, messaging, and uploading files all require a registered and confirmed account.

- [x] **7. Sign Up Flow**
  - _Decision_: **Standard Email Confirmation**.
  - _Details_: Users register, confirm their email via Supabase Auth, and log in seamlessly.

- [x] **8. Public Read Access**
  - _Decision_: **Read-Only Global Feed for unauthenticated users**.
  - _Details_: Non-logged-in visitors can browse published ideas on the Global Feed, acting as a sign-up funnel.
