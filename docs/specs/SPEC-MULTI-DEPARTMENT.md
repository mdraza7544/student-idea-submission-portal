# Specification: Multi-Department Architecture (Phase 6)

This document details the architectural specifications for the multi-tenant, department-based isolation system introduced in Phase 6 of the Student Idea Submission Portal.

---

## 1. Context & Isolation Architecture

To support massive university-wide scale while preventing clutter and data leaks, the portal groups all entities into strict "tenant boundaries" based on academic **Departments** (e.g., Computer Science, Mechanical Engineering). 

* **Data Isolation**: A student in the CSE department cannot see ideas, messages, or groups belonging to the Mechanical Engineering department.
* **Role Hierarchy**: The system supports `member` (standard student), `hod` (Head of Department), and `super_admin` (global administrator).

---

## 2. Schema Specifications

### `public.departments` Table
The central tenant definition table.
```sql
CREATE TABLE public.departments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,       -- e.g., "Computer Science & Engineering"
  code TEXT NOT NULL UNIQUE,       -- e.g., "CSE"
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);
```

### Profile & Group Extensions
Both `profiles` and `groups` store a foreign key mapping them directly to a department boundary.
```sql
ALTER TABLE public.profiles
  ADD COLUMN department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (role IN ('super_admin', 'hod', 'member'));

ALTER TABLE public.groups
  ADD COLUMN department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE;
```

---

## 3. RLS Strategy (Row-Level Security)

Instead of filtering data in the frontend (which is insecure), PostgreSQL RLS absolutely enforces boundaries at the database layer using `SECURITY DEFINER` helper functions.

### Helper Functions
```sql
CREATE OR REPLACE FUNCTION public.get_user_department_id()
RETURNS UUID AS $$
  SELECT department_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;
```

### Isolation Rules
* **Profiles**: Users can only `SELECT` profiles where `department_id = get_user_department_id()`.
* **Ideas**: Users can only `SELECT` ideas if the idea's author belongs to their department.
* **Groups**: Users can only `SELECT` groups where `department_id = get_user_department_id()`.
* **Messages**: Users can only message other users within their identical department boundary.
* **Exception**: `super_admin` role inherently bypasses department filters to render global dashboards.

---

## 4. Frontend Routing & Gating

The React Router utilizes specialized Layout components to enforce administrative boundaries on the client side:

1. **`AdminRoute`**: Used for `/admin`. Mounts only if the user is an `hod` (or a `super_admin`). Scopes data specifically to the HOD's own department.
2. **`SuperAdminRoute`**: Used for `/super-admin`. Mounts only if the user is a `super_admin`. Provides a global directory of all departments and users.

---

## 5. Security & Flow Considerations

* **Department Assignment**: During registration, users select their department from a public dropdown. This `departmentId` is attached to Supabase Auth metadata and securely injected into the `profiles` table via the `handle_new_user` Postgres trigger.
* **Role Escalation**: Standard users cannot escalate their own role. HODs are assigned exclusively by a Super Admin via the `/super-admin` interface.
* **Super Admin Bootstrap**: For absolute security, the initial Super Admin account can only be created via a manual SQL database transaction, completely isolated from frontend exploit attempts.
