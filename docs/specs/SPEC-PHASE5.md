# SPEC-PHASE5: Notification System & Admin Panel

## 1. Objective
Finalize the Student Idea Submission Portal by implementing real-time notifications for user engagement and a role-based Admin Panel for system moderation. Ensure the application features robust error handling, loading states, and mobile responsiveness.

## 2. Scope

### 2.1 Notifications
- **Database (`notifications` table):**
  - Fields: `id`, `user_id` (FK), `type` (enum), `title`, `content`, `is_read`, `reference_id`, `created_at`.
  - Triggers: Automatically insert rows on `new_idea`, `new_message`, and `group_join`.
- **UI Components:**
  - `NotificationPanel.tsx`: A dropdown panel from the Navbar bell icon showing the latest notifications.
  - `NotificationsPage.tsx`: Full-page view of notification history with filtering capabilities.
- **State Management:**
  - `NotificationContext.tsx`: Manages real-time Supabase subscriptions and toast alerts.

### 2.2 Admin Panel
- **Access Control:**
  - `AdminRoute.tsx`: Protects `/admin` routes. Only users with `profile.role === 'admin'` can access them.
- **Admin Dashboard (`AdminPage.tsx`):**
  - **Metrics:** Display total users, groups, and ideas.
  - **User Management:** View all users, modify roles (e.g., promote to moderator/admin), and suspend accounts.
  - **Content Moderation:** View all ideas (regardless of status), with the ability to delete or hide inappropriate content.

### 2.3 UX/UI Polish
- **Loading States:** Implement skeleton loaders (`animate-pulse`) across all major data-fetching views (Dashboard, Feed, Groups).
- **Empty States:** Provide friendly vector graphics and copy when a user has no ideas, groups, or messages.
- **Responsive Design:** Ensure the sidebar collapses into a hamburger menu on mobile devices, and data grids convert to single-column layouts.

## 3. Technical Requirements
- **Supabase Realtime:** Must subscribe to `INSERT` events on the `notifications` table where `user_id === auth.uid()`.
- **Toast Notifications:** Utilize a lightweight toast system (either custom or via a library like `react-hot-toast`, if not already using a custom implementation) for transient alerts.
- **Database Functions:** Deploy `005_ui_additions.sql` to establish the automation triggers.

## 4. Acceptance Criteria
1. When a student publishes an idea, all other students receive a `new_idea` notification in real-time.
2. Clicking the bell icon reveals the unread notifications count and list.
3. Users without the `admin` role are redirected to `/` when attempting to visit `/admin`.
4. Admins can successfully view the entire user base and delete ideas via the Admin Panel.
5. All pages look correct and are usable on a mobile viewport (375px width).
