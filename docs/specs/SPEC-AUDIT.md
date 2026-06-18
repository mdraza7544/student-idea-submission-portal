# Specification: Audit Logging & Role History

This document details the audit logging and role history tracking systems that provide enterprise-grade accountability for administrative actions.

---

## 1. Audit Logs

### Purpose
Track all privileged administrative actions with actor, target, and contextual metadata.

### Schema: `audit_logs`
| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| actor_id | UUID FK | User who performed the action |
| action | TEXT | Action identifier (e.g., `promote_hod`, `share_project`) |
| target_type | TEXT | Entity type (`profile`, `group`, `shared_project`) |
| target_id | UUID | ID of the affected entity |
| metadata | JSONB | Action-specific details (old/new values, reasons) |
| department_id | UUID FK | Department context for the action |
| created_at | TIMESTAMPTZ | Timestamp of the action |

### Tracked Actions
| Action | Trigger | Target Type |
|---|---|---|
| `promote_hod` | Super Admin promotes user | profile |
| `demote_hod` | Super Admin demotes user | profile |
| `complete_project` | Group Admin / HOD marks group as completed | group |
| `share_project` | Super Admin shares project university-wide | shared_project |
| `delete_idea` | Admin deletes an idea | idea |
| `toggle_idea_status` | Admin changes idea publish status | idea |

### RLS Policies
- **SELECT**: `super_admin` (global) or `hod` (own department only via `department_id`)
- **INSERT**: `super_admin` or `hod` only

### UI Location
- **SuperAdminPage → Audit Log tab**: Chronological feed of all administrative actions with actor name, action type, target reference, and timestamp
- Color-coded action icons (indigo for promote, red for demote, purple for share, emerald for complete)

---

## 2. Role History

### Purpose
Maintain an immutable record of every role change for compliance and accountability.

### Schema: `role_history`
| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| profile_id | UUID FK | User whose role changed |
| old_role | TEXT | Previous role value |
| new_role | TEXT | New role value |
| changed_by | UUID FK | Admin who made the change |
| reason | TEXT | Optional reason for the change |
| created_at | TIMESTAMPTZ | Timestamp of the change |

### RLS Policies
- **SELECT**: `super_admin` only
- **INSERT**: `super_admin` or `hod`

### Service Layer
The `roleManagement.service.ts` automatically creates both `role_history` and `audit_logs` entries on every promote/demote action, ensuring zero manual tracking is required.

---

## 3. Security Properties

1. **Immutability**: No `UPDATE` or `DELETE` policies exist on either table
2. **Escalation Prevention**: Only `super_admin` can modify user roles; HODs cannot self-promote
3. **Department Isolation**: Audit logs carry `department_id` so HODs only see actions within their own department
4. **Metadata Traceability**: The JSONB `metadata` field captures before/after state for forensic review
