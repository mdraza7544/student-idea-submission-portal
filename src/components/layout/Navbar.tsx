import React, { useState } from 'react';
import { User as UserIcon, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { NotificationPanel } from '../notifications/NotificationPanel';

export const Navbar: React.FC = () => {
  const { profile, signOut } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const navigate = useNavigate();

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  return (
    <header className="h-16 border-b border-border bg-surface px-6 flex items-center justify-between sticky top-0 z-20">
      {/* Welcome Banner */}
      <div>
        <h2 className="text-sm text-muted font-medium">
          {getGreeting()},
        </h2>
        <h1 className="text-lg font-bold text-foreground">
          {profile?.full_name || profile?.username || 'Student'}
        </h1>
      </div>

      {/* Action Tray */}
      <div className="flex items-center gap-4">
        <NotificationPanel />

        {/* Dropdown Container */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 hover:opacity-90 focus:outline-none"
            aria-expanded={dropdownOpen}
            aria-haspopup="true"
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Avatar"
                className="w-8 h-8 rounded-full object-cover border border-border shadow-sm"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs shadow-sm">
                {(profile?.full_name || 'U').charAt(0).toUpperCase()}
              </div>
            )}
          </button>

          {/* User Options Dropdown */}
          {dropdownOpen && (
            <>
              {/* Backdroplet for closing click */}
              <div 
                className="fixed inset-0 z-10" 
                onClick={() => setDropdownOpen(false)}
              ></div>
              
              <div className="absolute right-0 mt-2 w-48 bg-surface border border-border rounded-lg shadow-lg py-1.5 z-20 animate-fade-in">
                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    navigate('/profile');
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-foreground hover:bg-surface-muted flex items-center gap-2"
                >
                  <UserIcon className="w-4 h-4 text-muted" />
                  <span>My Profile</span>
                </button>
                
                <hr className="my-1 border-border" />
                
                <button
                  onClick={handleSignOut}
                  className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
