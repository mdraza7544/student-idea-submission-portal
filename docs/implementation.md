# Student Idea Submission Portal - Implementation Guide

This document outlines the technical architecture and implementation steps for the portal.

## Tech Stack
- **Frontend**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS (Clean, Professional, Small Radii)
- **Backend/Auth**: Supabase
- **Storage**: Supabase Storage
- **Icons**: Lucide React
- **Forms**: React Hook Form + Zod

## Project Structure
```text
src/
├── assets/          # Static assets
├── components/      # Reusable UI components
│   ├── ui/          # Basic UI elements (Button, Input, etc.)
│   ├── layout/      # Layout components (Navbar, Sidebar)
│   └── features/    # Feature-specific components (PostCard, MessageList)
├── contexts/        # React Contexts (Auth, Notification)
├── hooks/           # Custom React hooks
├── lib/             # Third-party library configs (supabase, storage)
├── pages/           # Page components
├── services/        # API and external services
├── types/           # TypeScript interfaces/types
└── utils/           # Helper functions
```

## Database Schema (Supabase)
### Tables
1. **departments**
   - id: uuid
   - name: text
   - code: text
   - description: text
   - created_at: timestamp

2. **profiles**
   - id: uuid (references auth.users)
   - username: text
   - full_name: text
   - avatar_url: text
   - bio: text
   - role: text (super_admin, hod, member)
   - department_id: uuid (references departments.id)
   - updated_at: timestamp

2. **ideas**
   - id: uuid
   - title: text
   - description: text
   - content: text
   - author_id: uuid (references profiles.id)
   - status: text (draft, published)
   - created_at: timestamp

4. **groups**
   - id: uuid
   - name: text
   - description: text
   - creator_id: uuid (references profiles.id)
   - department_id: uuid (references departments.id)
   - created_at: timestamp

5. **group_members**
   - group_id: uuid
   - profile_id: uuid
   - role: text (admin, member)

6. **messages**
   - id: uuid
   - sender_id: uuid
   - receiver_id: uuid
   - content: text
   - is_read: boolean
   - created_at: timestamp

7. **assets**
   - id: uuid
   - name: text
   - s3_url: text (URL to native storage retrieval link)
   - file_type: text
   - uploader_id: uuid
   - group_id: uuid (optional)
   - created_at: timestamp

8. **shared_projects**
   - id: uuid
   - group_id: uuid (references groups.id)
   - shared_by: uuid (references profiles.id)
   - department_id: uuid (references departments.id)
   - title: text
   - summary: text
   - completed_at: timestamp
   - shared_at: timestamp
   - is_featured: boolean
   - metadata: jsonb

9. **archived_messages**
   - id: uuid
   - original_message_id: uuid
   - shared_project_id: uuid (references shared_projects.id)
   - sender_id: uuid
   - receiver_id: uuid
   - content: text
   - original_created_at: timestamp
   - archived_at: timestamp

10. **audit_logs**
    - id: uuid
    - actor_id: uuid (references profiles.id)
    - action: text
    - target_type: text
    - target_id: uuid
    - metadata: jsonb
    - department_id: uuid
    - created_at: timestamp

11. **role_history**
    - id: uuid
    - profile_id: uuid (references profiles.id)
    - old_role: text
    - new_role: text
    - changed_by: uuid (references profiles.id)
    - reason: text
    - created_at: timestamp

## Environment Variables (.env)
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Design Tokens (Tailwind)
- **Border Radius**: `rounded-md` (6px) or `rounded-lg` (8px).
- **Colors**: Solid primary (e.g., Indigo/Blue), Slate grays for UI, White backgrounds.
- **Animations**: Subtle transitions (150ms-300ms), no heavy entrance effects.
