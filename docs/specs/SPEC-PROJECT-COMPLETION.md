# Specification: Project Completion & Sharing Workflow

This document details the completion and university-wide sharing workflow for student projects within the Student Idea Submission Portal.

---

## 1. Completion Trigger

A project (group) can be marked as `completed` by either:

1. **Group Admin** — any user with `group_members.role = 'admin'` for that group
2. **Department HOD** — any user with `profiles.role = 'hod'` in the same department

### Completion Effects

When a group is marked as completed:
1. `groups.status` is set to `'completed'`
2. All linked published ideas (`ideas.group_id = group.id AND status = 'published'`) are updated to `status = 'completed'`
3. An entry is created in `audit_logs`
4. A visual banner is shown on the GroupDetailPage indicating completion status
5. Join/leave actions are disabled for the group

---

## 2. Sharing Workflow

Once a project is completed, the **Super Admin** can share it university-wide:

```mermaid
sequenceDiagram
    participant GA as Group Admin / HOD
    participant DB as Database
    participant SA as Super Admin
    participant Archive as Archive Page

    GA->>DB: Mark group as completed
    DB-->>DB: Update group.status & idea statuses
    SA->>DB: Review completed projects tab
    SA->>DB: Click "Share University-Wide"
    DB-->>DB: Create shared_projects record
    DB-->>DB: Archive group messages
    DB-->>DB: Create audit_log entry
    Archive-->>Archive: Project visible to all users
```

### Share Project Modal

The Super Admin sees a modal with:
- **Project Title** (pre-filled with group name, editable)
- **Summary** (optional description for the archive)
- Confirm/Cancel buttons

### Post-Share Effects

1. A `shared_projects` record is created
2. All messages between group members are copied to `archived_messages`
3. An `audit_logs` entry records the sharing action
4. The project becomes visible on the `/archive` page to all authenticated users

---

## 3. Database Schema

### `shared_projects` Table
| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| group_id | UUID FK | References the completed group |
| shared_by | UUID FK | Super Admin who shared it |
| department_id | UUID FK | Department of the group |
| title | TEXT | Display title for the archive |
| summary | TEXT | Optional description |
| completed_at | TIMESTAMPTZ | When the project was completed |
| shared_at | TIMESTAMPTZ | When the project was shared |
| is_featured | BOOLEAN | Whether to feature on the archive page |
| metadata | JSONB | Extensible metadata |

### RLS Policies
- **SELECT**: All authenticated users (university-wide visibility)
- **INSERT/UPDATE/DELETE**: `super_admin` only

---

## 4. Service Layer

### `projectCompletion.service.ts`
- `markGroupCompleted(groupId, actorId)` — Updates group and idea statuses, creates audit log

### `archive.service.ts`
- `shareProject(groupId, actorId, title, summary?)` — Creates shared_projects record, archives messages
- `getSharedProjects(departmentId?)` — Fetches shared projects with joins
- `getSharedProjectDetail(sharedProjectId)` — Full detail with team, ideas, assets

---

## 5. Frontend Components

- **GroupDetailPage**: "Mark as Completed" button + completion banner
- **SuperAdminPage → Completed tab**: Review and share completed projects
- **ShareProjectModal**: Inline in SuperAdminPage for title/summary input
