# System Architecture & Technical Specifications
**Student Idea Submission and Project Management Portal**

## 1. Overview and User Roles
The platform facilitates the submission, review, and execution of student ideas and projects through a structured hierarchical workflow.

### User Roles (RBAC)
1. **Student (`student` / `member`)**: Can create groups, become Group Leaders, submit individual ideas directly to HODs, or submit projects under specific Faculty members.
2. **Group Leader (`admin` in group context)**: Can manually add/remove members to their group and delete their own group.
3. **Faculty Member (`faculty`)**: Reviews, approves, or rejects projects assigned to them by students. Forwards approved projects to the HOD.
4. **HOD (Head of Department) (`hod`)**: Verifies individual student ideas directly. Verifies projects approved by Faculty. Can dismantle any group. Forwards approved submissions to the Principal.
5. **Principal / Super Admin (`super_admin`)**: Final authority. Reviews HOD-approved submissions for ultimate approval/rejection. Has global visibility over all entities.

---

## 2. Complete Database Schema (ER Diagram)

```mermaid
erDiagram
    PROFILES ||--o{ GROUPS : "creates"
    PROFILES ||--o{ GROUP_MEMBERS : "belongs to"
    PROFILES ||--o{ IDEAS : "authors (Student)"
    PROFILES ||--o{ IDEAS : "reviews (Faculty)"
    GROUPS ||--o{ GROUP_MEMBERS : "contains"
    GROUPS ||--o{ IDEAS : "associates"
    DEPARTMENTS ||--o{ PROFILES : "has"

    PROFILES {
        uuid id PK
        string role "student | faculty | hod | super_admin"
        uuid department_id FK
        string full_name
    }

    GROUPS {
        uuid id PK
        string name
        uuid creator_id FK
        uuid department_id FK
    }

    GROUP_MEMBERS {
        uuid group_id PK,FK
        uuid profile_id PK,FK
        string role "admin | member"
    }

    IDEAS {
        uuid id PK
        string title
        string description
        string type "individual | faculty_project"
        uuid author_id FK
        uuid group_id FK
        uuid faculty_id FK "Nullable"
        string status "draft | pending_faculty | faculty_approved | pending_hod | hod_approved | principal_approved | rejected"
        text remarks
        timestamp created_at
    }
```

---

## 3. SQL Tables and Relationships (Key Changes)

### `profiles` Table Update
- **Role Constraint**: Expand `role` to include `'faculty'`, `'student'`, `'hod'`, `'super_admin'`.

### `groups` Table Update
- **is_public**: Default to `false` (Private by default).

### `ideas` (Projects & Ideas) Table Update
- Add **`type`**: `VARCHAR` (`'individual'`, `'faculty_project'`).
- Add **`faculty_id`**: `UUID REFERENCES profiles(id)` (Nullable).
- Add **`status`**: Expanded state machine:
  - `draft`
  - `pending_faculty_review`
  - `faculty_approved`
  - `faculty_rejected`
  - `pending_hod_review`
  - `hod_approved`
  - `hod_rejected`
  - `principal_approved`
  - `principal_rejected`
- Add **`remarks`**: JSONB or Text array to store feedback from Faculty, HOD, and Principal.

---

## 4. Workflows and Sequence Diagrams

### Workflow 1: Individual Idea Submission
```mermaid
sequenceDiagram
    participant S as Student
    participant H as HOD
    participant P as Principal

    S->>H: Submit Individual Idea
    Note over H: Status: pending_hod_review
    alt HOD Rejects
        H-->>S: Reject with Remarks
    else HOD Approves
        H->>P: Forward to Principal
        Note over P: Status: hod_approved
        alt Principal Rejects
            P-->>S: Reject
        else Principal Approves
            P-->>S: Final Approval (Status: principal_approved)
        end
    end
```

### Workflow 2: Faculty-Based Project Submission
```mermaid
sequenceDiagram
    participant S as Student (or Group Leader)
    participant F as Faculty Member
    participant H as HOD
    participant P as Principal

    S->>F: Submit Project to specific Faculty
    Note over F: Status: pending_faculty_review
    alt Faculty Rejects
        F-->>S: Reject with Remarks
    else Faculty Approves
        F->>H: Forward to HOD
        Note over H: Status: faculty_approved
        alt HOD Rejects
            H-->>S: Reject with Remarks
        else HOD Approves
            H->>P: Forward to Principal
            Note over P: Status: hod_approved
            P->>P: Final Approval/Rejection
        end
    end
```

### Workflow 3: Group Management
```mermaid
sequenceDiagram
    participant S as Student (Group Leader)
    participant M as Group Member
    participant H as HOD

    S->>S: Create Group (Becomes Admin)
    S->>M: Manually Add Member to Group
    S->>M: Manually Remove Member
    H->>S: Dismantle Group (Deletes Group, keeps Projects)
```

---

## 5. REST APIs (Supabase RPCs / Data Fetching)
- `POST /rest/v1/groups`: Create group (private by default).
- `POST /rest/v1/group_members`: (Group Leader Only) Add member to group.
- `DELETE /rest/v1/group_members`: (Group Leader Only) Remove member from group.
- `DELETE /rest/v1/groups`: (Group Leader OR HOD) Dismantle/Delete group.
- `PATCH /rest/v1/ideas`: Update status and append remarks (Faculty, HOD, Principal).

---

## 6. Dashboard Features by Role

### Student / Group Leader Dashboard
- **Group Management**: UI to search students and "Invite/Add" them to the group. UI to remove members.
- **Submissions**: Split view for "Individual Ideas" and "Faculty Projects". Option to select a Faculty Member from a dropdown when submitting a project.

### Faculty Dashboard [NEW]
- **Review Queue**: List of all projects submitted to them (`faculty_id = current_user.id` AND `status = pending_faculty_review`).
- **Action Modal**: Ability to "Approve & Forward to HOD" or "Reject", with a required text field for Remarks.

### HOD Dashboard
- **Idea Verification Queue**: List of individual ideas submitted by students in their department (`type = individual` AND `status = pending_hod_review`).
- **Project Verification Queue**: List of projects approved by faculty (`type = faculty_project` AND `status = faculty_approved`).
- **Group Oversight**: A list of all groups in the department with a red "Dismantle Group" action button.

### Principal (Super Admin) Dashboard
- **Final Approval Queue**: List of all submissions forwarded by HODs (`status = hod_approved`).
- **Global Visibility**: View all groups, faculty, and statistics across the institution.

---

## 7. Edge Cases and Validation Rules
1. **Dismantling Groups**: When an HOD dismantles a group, the `group_id` foreign key on the `ideas` table should be set to `NULL` (ON DELETE SET NULL), ensuring the project data survives the group deletion.
2. **Adding Members**: A Group Leader cannot add a student who is already in another group (if mutually exclusive group rules apply), or they must validate the student belongs to the same department.
3. **Faculty Selection**: A student can only select a Faculty Member belonging to their own department.
4. **Visibility**: Students cannot see private groups they do not belong to.

---

## 8. Notification System
- **Event Triggers**:
  - *Submission Forwarded*: Triggers when Faculty approves (alerts HOD), or HOD approves (alerts Principal).
  - *Status Update*: Triggers when any reviewer Approves/Rejects a submission (alerts Author/Group Leader).
  - *Group Changes*: Triggers when a Group Leader adds a member, or when an HOD dismantles a group.
