# Specifications Sheet: Phase 3 — Groups & Collaboration

This document serves as the formal specification sheet for the **Groups, Memberships, & Real-time Collaboration** subsystem in the Student Idea Submission Portal.

---

## 1. Schema Specifications

### `public.groups` Table Schema
```sql
CREATE TABLE public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) >= 3 AND char_length(name) <= 50),
  description TEXT CHECK (char_length(description) <= 250),
  is_public BOOLEAN DEFAULT true NOT NULL,
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

### `public.group_members` Table Schema
```sql
CREATE TABLE public.group_members (
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (group_id, profile_id)
);
```

### `public.messages` Table Schema
```sql
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) > 0),
  is_read BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

---

## 2. Frontend Routing Structure

* **`/groups` (Groups Listing Page)**
  * Displays a grid of all registered groups, showing names, Descriptions, member counts, and teammate avatar stacks.
  * Embeds an dynamic "Create Group" validated modal.
* **`/groups/:id` (Group Detail Page)**
  * A tabbed workspace compiling:
    * **Collaborators**: Active list of members and role badges.
    * **Team Proposals**: Published ideas bound to this group.
    * **Shared Asset Vault**: Group files ready to view (pre-scaffolded for Phase 4).
  * Conditional actions: Joins/Leaves, group moderations.
* **`/messages` (Real-time Messenger Page)**
  * Dual-column chat workspace displaying chat thread lists and scrollable chat feeds.
  * Features a profile search selector modal to initiate new threads.

---

## 3. Real-time WebSocket Messaging Mechanics

* **WebSocket Channel**: `messages_realtime_stream`
* **Event Type**: `postgres_changes` listening on `INSERT` on table `messages`.
* **Listener Flowchart**:
  ```mermaid
  sequenceDiagram
    participant Supabase as Supabase Realtime
    participant ClientA as Sender Client
    participant ClientB as Receiver Client
    
    ClientA->>Supabase: INSERT message (sender_id: A, receiver_id: B)
    Supabase-->>ClientA: WebSocket Broadcast payload
    Supabase-->>ClientB: WebSocket Broadcast payload
    Note over ClientA, ClientB: Check if payload involves current session
    ClientB->>ClientB: Append message to Active Thread, mark as read
  ```
* **UX Optimizations**:
  * Input is immediately cleaned upon hitting "Send" to provide zero-latency feedback.
  * Chat windows auto-scroll to the bottom (`scrollIntoView`) when new payloads are streamed.
