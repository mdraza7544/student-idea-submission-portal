# Specification: University Project Archive

This document details the public archive system where completed and shared student projects are showcased university-wide.

---

## 1. Overview

The Archive is a university-wide read-only showcase of completed student projects. Any authenticated user can browse the archive regardless of their department. The archive displays project summaries, team members, linked ideas, and downloadable assets.

---

## 2. Routes

| Route | Page | Access |
|---|---|---|
| `/archive` | Archive grid (all shared projects) | All authenticated users |
| `/archive/:id` | Shared project detail view | All authenticated users |

---

## 3. ArchivePage (`/archive`)

### Features
- **Search**: Filter projects by title or summary text
- **Department Filter**: Dropdown to filter by department (all departments or specific)
- **Project Count**: Display total matching projects
- **Project Cards**: Grid layout with gradient color bars, department badges, featured badges, titles, summaries, and dates

### Card Design
Each `SharedProjectCard` displays:
- Gradient color bar (amber → orange → rose)
- Department badge (code)
- Featured badge (if `is_featured = true`)
- Project title (2-line clamp)
- Summary text (3-line clamp)
- Shared date and department name

---

## 4. ArchiveDetailPage (`/archive/:id`)

### Sections

#### Header
- Gradient color bar
- "Shared Project" badge + department code badge
- Title, summary, team count, idea count, shared date

#### Project Timeline
Visual horizontal timeline with milestone dots:
1. **Project Created** — `group.created_at`
2. **Completed** — `shared_project.completed_at`
3. **Shared University-Wide** — `shared_project.shared_at`

#### Tabs
| Tab | Content | Access |
|---|---|---|
| Overview | Team members list with avatars and roles | All users |
| Ideas | Published/completed ideas with tags and authors | All users |
| Assets | Downloadable project files with metadata | All users |
| Messages | Archived message audit viewer | Super Admin only |

---

## 5. Archived Messages (Super Admin Only)

The Messages tab is only visible to users with `role = 'super_admin'`. It displays:
- Read-only chronological chat history
- Sender → Receiver labels
- Original timestamps (from `original_created_at`)
- Message content

These are immutable copies stored in the `archived_messages` table. The original `messages` table remains private and unaffected.

---

## 6. RLS & Security

- `shared_projects` SELECT is open to all authenticated users
- `archived_messages` SELECT is restricted to `super_admin` only
- No UPDATE or DELETE policies exist on archive tables (immutable records)
