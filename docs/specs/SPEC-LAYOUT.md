# Specification: Visual Layout & Design System

This document outlines the layout mechanics, responsive behaviors, and specific CSS/Tailwind design tokens utilized within the Portal application.

---

## 1. Design System Tokens

The application strictly adheres to a CSS-variable-backed color palette to maintain absolute consistency:

| Token Category | Variable Name | Hex Code | Visual Application |
|---|---|---|---|
| **Backgrounds** | `--background` | `#FFFFFF` | Core main content panels |
| | `--surface-muted` | `#F8FAFC` | Dashboard widgets, general card backgrounds |
| **Typography** | `--foreground` | `#0F172A` | Primary text headings |
| | `--text-muted` | `#64748B` | Subheadings, dates, helper messages |
| **Dividers** | `--border` | `#E2E8F0` | Structural borders, horizontal rules |
| **Primary Theme**| `--primary` | `#4F46E5` | Focus rings, buttons, navigation highlights |
| | `--primary-hover`| `#4338CA` | Hover states |
| **Sidebar (Dark)**| `--sidebar-bg` | `#0F172A` | Left-hand fixed navigation column |
| | `--sidebar-active`| `#4F46E5` | Active nav link card background |
| | `--sidebar-text` | `#CBD5E1` | Inactive nav link labels |
| **Borders** | `--radius` | `8px` | Standard border radius (`rounded-lg`) |

---

## 2. Layout Structure & Routing Composition

The core application wrapper is composed of three primary blocks inside `src/components/layout/AppLayout.tsx`:

```text
+-------------------------------------------------------+
|                                                       |
|   SIDEBAR (Fixed, w-64, bg-slate-900)                 |
|   +-----------------------+-----------------------+   |
|   |                       |  NAVBAR (Sticky)      |   |
|   | Portal App Header     |  Greeting & Bell      |   |
|   |                       +-----------------------+   |
|   | Navigation Links      |                       |   |
|   | - Dashboard           |  OUTLET (Scrollable)  |   |
|   | - Global Feed         |  Main Page views      |   |
|   | - Groups              |                       |   |
|   | - Messages            |                       |   |
|   | - Assets              |                       |   |
|   | - Profile             |                       |   |
|   |                       |                       |   |
|   | Admin Panel Link(s)   |                       |   |
|   | - Department Admin    |                       |   |
|   | - Super Admin         |                       |   |
|   |                       |                       |   |
|   | Avatar Footer         |                       |   |
|   +-----------------------+-----------------------+   |
|                                                       |
+-------------------------------------------------------+
```

---

## 3. Sidebar Components & Gating

* **Initials Avatar Bubble**: When a profile avatar URL is absent, the sidebar renders a helper initials card (`"Jane Doe" -> "JD"`) to ensure visual polish.
* **Role Gated Links**: The Admin links are appended conditionally based on department context:
  ```tsx
  {isAdmin && (
    <NavLink to={isSuperAdmin ? "/super-admin" : "/admin"}>
      {isSuperAdmin ? 'Super Admin' : 'Department Admin'}
    </NavLink>
  )}
  ```
* **Avatar Footer Details**: The footer displays the user's specific `department_id` code (e.g., "CSE") alongside their role title to provide immediate context of their multi-tenant scope.

---

## 4. Navbar Component

* **Greetings**: The navbar contains a dynamic greeting string based on local clock hours (`Good morning` before 12:00, `Good afternoon` before 18:00, and `Good evening` thereafter).
* **Profile Dropdown Menu**: A dropdown card holds account navigation controls (My Profile, Sign Out).
* **Notification Indicator**: An indigo dot rests atop the notification bell trigger to signal system changes.

---

## 5. Global CSS Helper Classes

To ensure styling consistency, reusable classes are mapped under `@layer components` in `src/index.css`:

```css
/* Core Primary Action */
.btn-primary {
  @apply inline-flex items-center justify-center px-4 py-2 bg-primary text-white font-medium text-sm rounded-lg hover:bg-primary-hover active:scale-[0.98] transition-all;
}

/* Secondary Structural Action */
.btn-secondary {
  @apply inline-flex items-center justify-center px-4 py-2 border border-border bg-surface text-foreground hover:bg-surface-muted active:scale-[0.98] transition-all;
}

/* Input Fields */
.form-input {
  @apply w-full px-3 py-2 bg-surface border border-border text-foreground rounded-lg text-sm transition-colors focus:ring-2 focus:ring-primary/20 focus:border-primary;
}
```
