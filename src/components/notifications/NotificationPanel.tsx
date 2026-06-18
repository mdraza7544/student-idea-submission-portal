import React, { useState, useRef, useEffect } from 'react';
import { Bell, CheckCircle, MessageSquare, UserPlus, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../contexts/NotificationContext';
import { formatDistanceToNow } from '../../lib/utils.ts';
import type { AppNotification } from '../../types';

export const NotificationPanel: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();

  // Close panel when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const getIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'new_idea': return <Info className="w-4 h-4 text-indigo-500" />;
      case 'new_message': return <MessageSquare className="w-4 h-4 text-emerald-500" />;
      case 'group_join': return <UserPlus className="w-4 h-4 text-blue-500" />;
      default: return <Bell className="w-4 h-4 text-slate-500" />;
    }
  };

  const handleNotificationClick = (notification: AppNotification) => {
    if (!notification.is_read) {
      markAsRead(notification.id);
    }
    
    setIsOpen(false);
    
    // Route based on notification type
    if (notification.type === 'new_idea' && notification.reference_id) {
      navigate(`/ideas/${notification.reference_id}`);
    } else if (notification.type === 'new_message') {
      navigate('/messages');
    } else if (notification.type === 'group_join' && notification.reference_id) {
      navigate(`/groups/${notification.reference_id}`);
    } else {
      navigate('/notifications');
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        className="p-2 text-muted hover:text-foreground hover:bg-surface-muted rounded-full relative transition-colors duration-150"
        aria-label="Notifications"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-3 w-3 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-white ring-2 ring-surface">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 md:w-96 bg-white border border-border rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="px-4 py-3 border-b border-border bg-slate-50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Notifications</h3>
            {unreadCount > 0 && (
              <button 
                onClick={markAllAsRead}
                className="text-[11px] font-semibold text-primary hover:text-primary/80 transition-colors flex items-center gap-1"
              >
                <CheckCircle className="w-3 h-3" />
                Mark all as read
              </button>
            )}
          </div>
          
          <div className="max-h-[350px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="py-8 px-4 text-center text-slate-500">
                <Bell className="w-8 h-8 mx-auto text-slate-200 mb-2" />
                <p className="text-sm">You have no notifications yet.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {notifications.slice(0, 10).map((notification) => (
                  <li key={notification.id}>
                    <button
                      onClick={() => handleNotificationClick(notification)}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-3 ${
                        !notification.is_read ? 'bg-indigo-50/30' : ''
                      }`}
                    >
                      <div className={`mt-0.5 p-1.5 rounded-full ${!notification.is_read ? 'bg-white shadow-sm' : 'bg-slate-100'}`}>
                        {getIcon(notification.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-semibold ${!notification.is_read ? 'text-slate-900' : 'text-slate-700'}`}>
                          {notification.title}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                          {notification.content}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1 font-medium">
                          {formatDistanceToNow(notification.created_at)}
                        </p>
                      </div>
                      {!notification.is_read && (
                        <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-2"></div>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          
          <div className="border-t border-border p-2 bg-slate-50">
            <button
              onClick={() => {
                setIsOpen(false);
                navigate('/notifications');
              }}
              className="w-full py-2 text-xs font-bold text-center text-slate-600 hover:text-slate-900 transition-colors"
            >
              View All Notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
