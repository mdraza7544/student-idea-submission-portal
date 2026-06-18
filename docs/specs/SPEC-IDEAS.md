# Specifications Sheet: Phase 2 — Ideas & Global Feed

This document serves as the formal specification sheet for the **Ideas & Global Feed** subsystem in the Student Idea Submission Portal.

---

## 1. Schema Specifications

### `public.ideas` Table Relational Schema
```sql
CREATE TABLE public.ideas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(title) >= 5 AND char_length(title) <= 100),
  description TEXT NOT NULL CHECK (char_length(description) >= 10 AND char_length(description) <= 300),
  content TEXT NOT NULL CHECK (char_length(content) >= 20),
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.idea_status NOT NULL DEFAULT 'draft'::public.idea_status,
  tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

---

## 2. Frontend Routing Structure

* **`/feed` (Global Feed Page)**
  * Renders a searchable grid of all published student concepts within the user's specific department.
  * Fetches `ideas` where `status = 'published'` sorted in reverse chronological order (`created_at DESC`). RLS automatically filters by `department_id`.
* **`/my-ideas` (Student Portfolio Page)**
  * Displays user-specific ideas (`author_id = auth.uid()`).
  * Features separate tabs filtering **Published Concepts** versus **Drafts**.
* **`/ideas/:id` (Idea Detail & Editor Page)**
  * Shows full proposal details including summary overview, detailed proposal content, linked group badge, and category tags.
  * Authors are granted inline editing capability through a simple click toggle.
* **`/submit-idea` (Idea Submission Form Page)**
  * Validated input console enabling students to draft or instantly publish.

---

## 3. Validation Logic & Zod Rules

Submission form bounds are governed by Zod validations:
1. **Title**: String, minimum length 5 characters, maximum 100 characters.
2. **Card Summary**: String, minimum length 10 characters, maximum 300 characters.
3. **Proposal Content**: Textarea, minimum length 20 characters.
4. **Group Linkage**: Optional UUID.
5. **Tags**: Dynamic string array, maximum length of 6 tags. Tag inputs accept custom alphanumeric phrases, triggered on hit of `Enter` or `,` keys.

---

## 4. UI Design System Elements

* **Dynamic Tag Badge Coloring**: A dedicated hash generator converts each tag string to a unique CSS badge configuration:
  ```typescript
  const colors = [
    'bg-indigo-50 text-indigo-700 border-indigo-100',
    'bg-sky-50 text-sky-700 border-sky-100',
    'bg-emerald-50 text-emerald-700 border-emerald-100',
    'bg-violet-50 text-violet-700 border-violet-100',
    'bg-rose-50 text-rose-700 border-rose-100',
    'bg-amber-50 text-amber-700 border-amber-100',
  ];
  ```
* **Status Badges**:
  * **Draft**: `bg-amber-50 text-amber-700 border-amber-100` (amber/gold tone).
  * **Published**: `bg-emerald-50 text-emerald-700 border-emerald-100` (emerald/green tone).
* **Hover Animation**: Idea cards feature a subtle `hover:-translate-y-0.5 hover:shadow-md transition-all duration-200` to indicate interactivity.
