import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ProtectedRoute, AdminRoute, SuperAdminRoute, FacultyRoute } from './components/layout/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';

// Pages
import { AuthPage } from './pages/AuthPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { GlobalFeedPage } from './pages/GlobalFeedPage';
import { GroupsPage } from './pages/GroupsPage';
import { GroupDetailPage } from './pages/GroupDetailPage';
import { MessagesPage } from './pages/MessagesPage';
import { AssetsPage } from './pages/AssetsPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SubmitIdeaPage } from './pages/SubmitIdeaPage';
import { IdeaDetailPage } from './pages/IdeaDetailPage';
import { MyIdeasPage } from './pages/MyIdeasPage';
import { AdminPage } from './pages/AdminPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import { ArchivePage } from './pages/ArchivePage';
import { ArchiveDetailPage } from './pages/ArchiveDetailPage';
import { FacultyDashboardPage } from './pages/FacultyDashboardPage';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <NotificationProvider>
        <Router>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Secure Member Area (Requires Active Session) */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/feed" element={<GlobalFeedPage />} />
                <Route path="/my-ideas" element={<MyIdeasPage />} />
                <Route path="/ideas/:id" element={<IdeaDetailPage />} />
                <Route path="/groups" element={<GroupsPage />} />
                <Route path="/groups/:id" element={<GroupDetailPage />} />
                <Route path="/messages" element={<MessagesPage />} />
                <Route path="/assets" element={<AssetsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/submit-idea" element={<SubmitIdeaPage />} />
                <Route path="/archive" element={<ArchivePage />} />
                <Route path="/archive/:id" element={<ArchiveDetailPage />} />
              </Route>
            </Route>

            {/* Secure Faculty Area */}
            <Route element={<FacultyRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/faculty" element={<FacultyDashboardPage />} />
              </Route>
            </Route>

            {/* Secure Admin Area (Requires Admin Privileges) */}
            <Route element={<AdminRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Route>

            {/* Secure Super Admin Area */}
            <Route element={<SuperAdminRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/super-admin" element={<SuperAdminPage />} />
              </Route>
            </Route>

            {/* Catch-all Wildcard Route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </NotificationProvider>
    </AuthProvider>
  );
};

export default App;
