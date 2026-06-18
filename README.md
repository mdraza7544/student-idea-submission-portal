# 🎓 Student Idea Submission Portal

> A production-grade, multi-department collaboration platform for university students to submit, discuss, and collaborate on ideas — built for **Sir M Visvesvaraya Institute of Technology (Sir MVIT)**.

Built with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Supabase** (Auth + PostgreSQL + Realtime + Storage).

---

## ✨ Key Features

### 🏛 Multi-Department Architecture
- Complete data isolation across **28 distinct departments** (CSE, MECH, CIVIL, etc.)
- Students can only interact within their assigned department
- Enforced at the database level with PostgreSQL Row-Level Security (RLS)

### 👥 Hierarchical Role System
| Role | Scope | Capabilities |
|------|-------|-------------|
| **Super Admin** | University-wide | Global overview, HOD assignments, university-wide archive, cross-department visibility |
| **HOD (Dept. Admin)** | Department | User management, content moderation, group management, project sharing to Super Admin |
| **Faculty** | Department | Faculty workspace, project review, cross-departmental messaging |
| **Member (Student)** | Department | Submit ideas, join groups, collaborate, message peers |

### 🔐 Secure Authentication
- Standard email/password with **Supabase email confirmation**
- Detailed onboarding: first/middle/last name, USN, department, semester, batch, mobile number
- Password reset flow with auto-redirect

### 💡 Idea Management
- Full CRUD with rich descriptions, hashtags/topics, and draft/publish workflows
- Global feed with real-time search (Supabase `ilike` + GIN indexes)
- Ideas optionally linked to collaboration groups

### 👫 Collaboration Groups
- Public (self-join) and private (admin-invite) workspaces
- Group completion lifecycle with HOD/admin marking and archival

### 💬 Real-Time Messaging
- Mini-messenger widget on Dashboard + full inbox page
- Powered by Supabase Realtime WebSocket subscriptions
- HOD/Admin-only messaging to Super Admin

### 📁 Asset Vault
- Secure file uploads via Supabase Storage
- Department and user-isolated storage buckets
- File categorization (Project Files, Documents, etc.)

### 🔔 Live Notifications
- In-app notification center with real-time alerts
- New messages, group invites, and idea interactions

---

## 🛠 Technology Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | React 18 |
| **Language** | TypeScript |
| **Build Tool** | Vite |
| **Styling** | Tailwind CSS v3 |
| **Icons** | Lucide React |
| **Routing** | React Router v6 |
| **Forms** | React Hook Form + Zod validation |
| **Backend** | Supabase (BaaS) |
| **Database** | PostgreSQL with strict RLS |
| **Realtime** | Supabase Realtime subscriptions |
| **Storage** | Supabase Storage buckets |

---

## 📁 Project Structure

```
Student-Idea-Submission-Portal/
├── public/                        # Static assets served by Vite
│   ├── favicon.svg
│   └── icons.svg
│
├── src/                           # Application source code
│   ├── assets/                    # Static images, logos, SVGs
│   │   ├── campus-bg.jpg
│   │   ├── sirmvit-logo.png
│   │   └── ...
│   │
│   ├── components/                # Reusable UI components
│   │   ├── assets/                #   File upload components
│   │   │   └── FileUploader.tsx
│   │   ├── ideas/                 #   Idea display components
│   │   │   └── IdeaCard.tsx
│   │   ├── layout/                #   App shell (sidebar, navbar, routing)
│   │   │   ├── AppLayout.tsx
│   │   │   ├── Navbar.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── ProtectedRoute.tsx
│   │   └── notifications/         #   Notification UI
│   │       └── NotificationPanel.tsx
│   │
│   ├── contexts/                  # React Context providers
│   │   ├── AuthContext.tsx         #   Session, profile, role checks
│   │   └── NotificationContext.tsx #   Toast queue, real-time alerts
│   │
│   ├── lib/                       # Third-party library wrappers
│   │   ├── supabase.ts            #   Supabase client singleton
│   │   ├── storage.ts             #   Storage upload/download helpers
│   │   └── utils.ts               #   Date formatting utilities
│   │
│   ├── pages/                     # Route-level page components
│   │   ├── AuthPage.tsx           #   Sign in / Sign up (tabbed)
│   │   ├── DashboardPage.tsx      #   Main dashboard with widgets
│   │   ├── GlobalFeedPage.tsx     #   Public idea feed
│   │   ├── AdminPage.tsx          #   HOD department admin panel
│   │   ├── SuperAdminPage.tsx     #   University-wide admin console
│   │   ├── FacultyDashboardPage.tsx
│   │   └── ...                    #   (19 pages total)
│   │
│   ├── services/                  # Business logic / API service layer
│   │   ├── archive.service.ts
│   │   ├── projectCompletion.service.ts
│   │   └── roleManagement.service.ts
│   │
│   ├── types/                     # TypeScript type definitions
│   │   └── index.ts               #   All DB entity interfaces
│   │
│   ├── utils/                     # Pure utility functions
│   │   └── cn.ts                  #   clsx + tailwind-merge helper
│   │
│   ├── App.tsx                    # Root component with router
│   ├── App.css                    # App-level styles
│   ├── main.tsx                   # React 18 entry point
│   └── index.css                  # Global styles & design tokens
│
├── database/                      # Database schema & migrations
│   └── migrations/                #   SQL scripts (run in order)
│       ├── 001_initial_schema.sql
│       ├── 002_rls_policies.sql
│       ├── ...
│       └── 020_fix_auth_users_null_tokens.sql
│
├── docs/                          # Project documentation
│   ├── DEVELOPMENT_PLAN.md        #   Phase-by-phase build plan
│   ├── implementation.md          #   Technical architecture guide
│   ├── specs/                     #   Per-feature specification docs
│   │   ├── SPEC-AUTH.md
│   │   ├── SPEC-LAYOUT.md
│   │   ├── SPEC-MULTI-DEPARTMENT.md
│   │   └── ...                    #   (12 spec documents)
│   └── reference/                 #   External reference material
│       └── sirmvit.html           #   College website reference
│
├── scripts/                       # Development & testing scripts
│   ├── tests/                     #   Supabase integration tests
│   │   ├── test-all-phases.js
│   │   ├── test-query.js
│   │   └── test-signin.js
│   └── migrations/                #   Migration runner helpers
│       └── apply-migration-005.js
│
├── .env.example                   # Environment variable template
├── .gitignore                     # Git exclusion rules
├── CONTRIBUTING.md                # Contribution guidelines
├── LICENSE                        # MIT License
├── README.md                      # This file
├── eslint.config.js               # ESLint flat config
├── index.html                     # Vite HTML entry point
├── package.json                   # Dependencies & scripts
├── postcss.config.js              # PostCSS configuration
├── tailwind.config.js             # Tailwind CSS configuration
├── tsconfig.json                  # TypeScript base config
├── tsconfig.app.json              # App-specific TS config
├── tsconfig.node.json             # Node-specific TS config
└── vite.config.ts                 # Vite build configuration
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18 or higher ([download](https://nodejs.org/))
- **npm** (included with Node.js) or **yarn**
- A **Supabase** account and project ([supabase.com](https://supabase.com))

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/Student-Idea-Submission-Portal.git
cd Student-Idea-Submission-Portal
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your Supabase project credentials:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

> Find these in your Supabase Dashboard → **Settings** → **API**

### 4. Initialize the Database

Run all SQL migration scripts in the Supabase SQL Editor **in numerical order**:

1. Open the **SQL Editor** in your [Supabase Dashboard](https://supabase.com/dashboard)
2. Execute each file from `database/migrations/` sequentially:

| Migration | Purpose |
|-----------|---------|
| `001_initial_schema.sql` | Core tables, triggers, enums |
| `002_rls_policies.sql` | Row-Level Security policies |
| `003_realtime.sql` | Realtime on messages |
| `004_seed_data.sql` | Dev seed data (requires user ID placeholders) |
| `005_ui_additions.sql` | Notifications table, triggers |
| `006_storage_setup.sql` | Storage bucket setup |
| `008_multi_department.sql` | 28 departments, tenant isolation RLS |
| `009_project_completion_archive.sql` | Archiving/sharing schema |
| `010_super_admin_features.sql` | Super Admin query functions |
| `011_profile_fields.sql` | Student metadata & trigger update |
| `012_group_messaging.sql` | Group messaging support |
| `013_faculty_workflows.sql` | Faculty workflow extensions |
| `014_create_faculty_rpc.sql` | Faculty RPC functions |
| `015_hod_create_hod.sql` | HOD creation functions |
| `016_faculty_table_integration.sql` | Faculty table integration |
| `017_faculty_credentials.sql` | Faculty credential handling |
| `018_fix_faculty_table_name.sql` | Table naming fix |
| `019_fix_auth_identities.sql` | Auth identity corrections |
| `020_fix_auth_users_null_tokens.sql` | Null token fixes |

### 5. Start the Development Server

```bash
npm run dev
```

The application will be available at **http://localhost:5173**

---

## 👑 First-Time Setup: Creating a Super Admin

Users cannot register as Super Admin via the UI for security reasons. After registering your first account, manually elevate it in the Supabase SQL Editor:

```sql
UPDATE public.profiles
SET role = 'super_admin'
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'your.email@example.com'
);
```

Refresh the application to access the **Super Admin Console** from the sidebar.

---

## 📜 Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite development server with HMR |
| `npm run build` | Type-check and build for production |
| `npm run lint` | Run ESLint on all TypeScript files |
| `npm run preview` | Preview the production build locally |

---

## 🏗 Architecture Overview

### Database (PostgreSQL on Supabase)

Key tables and their relationships:

| Table | Purpose |
|-------|---------|
| `departments` | Core tenant isolation (28 departments) |
| `profiles` | Extended user data linked to Supabase Auth |
| `ideas` | Student-submitted ideas with GIN-indexed tags |
| `groups` / `group_members` | Collaboration hubs with roles (admin, member) |
| `messages` | Real-time peer-to-peer chat |
| `assets` | File metadata for Supabase Storage objects |
| `notifications` | System event triggers |
| `shared_projects` | University-wide project archive |
| `audit_logs` / `role_history` | Administrative audit trail |

### Security Model

> All data isolation is enforced at the **database level** using PostgreSQL RLS and `SECURITY DEFINER` helper functions. Even if the frontend is bypassed, users cannot query or mutate data outside their assigned department.

| Table | Read | Insert | Update | Delete |
|-------|------|--------|--------|--------|
| `profiles` | Authenticated | Trigger only | Own row | Not allowed |
| `ideas` | Published → all; Draft → author | Authenticated | Author | Author |
| `groups` | Authenticated (public/joined) | Authenticated | Group admin | Group admin |
| `messages` | Sender or receiver | Authenticated | Receiver (mark read) | Sender |
| `assets` | Uploader or group member | Authenticated | Uploader | Uploader |
| `notifications` | Own rows | Triggers/functions | Own rows (mark read) | Own rows |

---

## 🎨 Design System

The UI follows a **dark sidebar + light main content** layout:

| Token | Value | Usage |
|-------|-------|-------|
| Sidebar BG | `#0F172A` (Slate-900) | Fixed dark sidebar |
| Sidebar Active | `#4F46E5` (Indigo-600) | Active nav highlight |
| Primary | `#4F46E5` (Indigo-600) | Buttons, active states |
| Surface | `#FFFFFF` | Main content area |
| Surface Muted | `#F8FAFC` (Slate-50) | Card backgrounds |
| Border | `#E2E8F0` (Slate-200) | Card borders, dividers |
| Tag Chip | `#E0E7FF` / `#4338CA` | Idea tag chips |
| Transition | `150ms ease-in-out` | All interactive elements |

---

## 🤝 Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development guidelines, branch naming conventions, and code quality requirements.

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.
