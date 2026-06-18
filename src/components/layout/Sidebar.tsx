import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Rss,
  Users,
  MessageSquare,
  FolderOpen,
  User,
  ShieldCheck,
  Lightbulb,
  Trophy
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export const Sidebar: React.FC = () => {
  const { profile, isAdmin, isSuperAdmin, isFaculty } = useAuth();

  const getInitials = () => {
    if (!profile?.full_name) return 'S';
    return profile.full_name
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/feed', label: 'Global Feed', icon: Rss },
    { to: '/groups', label: 'Groups', icon: Users },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/assets', label: 'Assets', icon: FolderOpen },
    { to: '/profile', label: 'My Profile', icon: User },
    { to: '/archive', label: 'Archive', icon: Trophy },
  ];

  return (
    <aside className="w-64 bg-sidebar-bg text-white h-screen fixed top-0 left-0 flex flex-col justify-between z-30 border-r border-slate-800">
      {/* Brand Header */}
      <div className="p-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center shadow-lg shadow-primary/30">
            <Lightbulb className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight tracking-wider uppercase">Sir MVIT</h1>
            <p className="text-xs text-sidebar-text">Idea Submission Portal</p>
          </div>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto py-4">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              isActive ? 'nav-item-active' : 'nav-item'
            }
          >
            <item.icon className="w-5 h-5 flex-shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}

        {/* Role Gated Admin Panel Link */}
        {isAdmin && (
          <NavLink
            to={isSuperAdmin ? "/super-admin" : "/admin"}
            className={({ isActive }) =>
              isActive ? 'nav-item-active bg-emerald-600 hover:bg-emerald-700' : 'nav-item text-emerald-400 hover:text-white hover:bg-emerald-500/10'
            }
          >
            <ShieldCheck className="w-5 h-5 flex-shrink-0" />
            <span>{isSuperAdmin ? 'Super Admin' : 'Department Admin'}</span>
          </NavLink>
        )}

        {/* Role Gated Faculty Dashboard Link */}
        {isFaculty && (
          <NavLink
            to="/faculty"
            className={({ isActive }) =>
              isActive ? 'nav-item-active bg-blue-600 hover:bg-blue-700' : 'nav-item text-blue-400 hover:text-white hover:bg-blue-500/10'
            }
          >
            <ShieldCheck className="w-5 h-5 flex-shrink-0" />
            <span>Faculty Dashboard</span>
          </NavLink>
        )}
      </nav>

      {/* Profile Footer Summary */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/40">
        <div className="flex items-center gap-3">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.full_name || 'Profile'}
              className="w-10 h-10 rounded-full object-cover border-2 border-primary"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-primary/20 border border-primary/30 text-primary flex items-center justify-center font-semibold text-sm">
              {getInitials()}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="text-xs font-semibold text-white truncate">
              {profile?.full_name || profile?.username || 'User Profile'}
            </h3>
            <p className="text-[10px] text-muted truncate capitalize">
              {profile?.department?.code ? `${profile.department.code} · ` : ''}{profile?.role?.replace('_', ' ') || 'member'}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
