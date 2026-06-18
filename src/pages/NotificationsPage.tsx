import React, { useState } from 'react';
import { Bell, CheckCircle, Trash2, MessageSquare, Info, UserPlus, Sparkles, Loader2 } from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { formatDistanceToNow } from '../lib/utils.ts';
import type { AppNotification } from '../types';
import { useNavigate } from 'react-router-dom';

export const NotificationsPage: React.FC = () => {
  const { notifications, markAsRead, markAllAsRead, deleteNotification } = useNotifications();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [testing, setTesting] = useState(false);

  const getIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'new_idea': return <Info className="w-5 h-5 text-indigo-500" />;
      case 'new_message': return <MessageSquare className="w-5 h-5 text-emerald-500" />;
      case 'group_join': return <UserPlus className="w-5 h-5 text-blue-500" />;
      default: return <Bell className="w-5 h-5 text-slate-500" />;
    }
  };

  const handleNotificationClick = (notification: AppNotification) => {
    if (!notification.is_read) {
      markAsRead(notification.id);
    }
    
    // Route based on notification type
    if (notification.type === 'new_idea' && notification.reference_id) {
      navigate(`/ideas/${notification.reference_id}`);
    } else if (notification.type === 'new_message') {
      navigate('/messages');
    } else if (notification.type === 'group_join' && notification.reference_id) {
      navigate(`/groups/${notification.reference_id}`);
    }
  };

  const handleSendTestNotification = async () => {
    if (!user) return;
    try {
      setTesting(true);
      // Insert a direct message to ourselves to trigger a database-level notification
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          receiver_id: user.id,
          content: 'This is a test notification generated dynamically to confirm the Realtime engine is fully connected!',
          is_read: false
        });

      if (error) throw error;
    } catch (err: any) {
      console.error('Error triggering notification test:', err);
      alert(err.message || 'Failed to dispatch test notification.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Bell className="w-6 h-6 text-primary" />
            Notifications
          </h1>
          <p className="text-sm text-muted mt-1">
            Stay updated with your groups, ideas, and messages.
          </p>
        </div>
        
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleSendTestNotification}
            disabled={testing}
            className="btn-secondary h-10 px-4 flex items-center gap-2"
          >
            {testing ? (
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
            ) : (
              <Sparkles className="w-4 h-4 text-primary" />
            )}
            <span>Send Test Notification</span>
          </button>

          {notifications.length > 0 && notifications.some(n => !n.is_read) && (
            <button
              onClick={markAllAsRead}
              className="btn-secondary h-10 px-4 flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              Mark all as read
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="bg-surface border border-border rounded-xl shadow-sm overflow-hidden">
        {notifications.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <div className="w-16 h-16 bg-surface-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <Bell className="w-8 h-8 text-muted" />
            </div>
            <h3 className="text-lg font-bold text-foreground mb-1">All caught up!</h3>
            <p className="text-sm text-muted max-w-sm mx-auto">
              You don't have any notifications right now. When something important happens, it'll show up here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {notifications.map((notification) => (
              <li 
                key={notification.id}
                className={`flex items-start gap-4 p-4 md:p-5 transition-colors ${
                  !notification.is_read ? 'bg-indigo-50/20 hover:bg-indigo-50/40' : 'hover:bg-surface-muted'
                }`}
              >
                <div className={`mt-0.5 p-2 rounded-full shrink-0 ${!notification.is_read ? 'bg-white shadow-sm ring-1 ring-border' : 'bg-surface-muted'}`}>
                  {getIcon(notification.type)}
                </div>
                
                <div 
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <p className={`text-sm md:text-base font-bold ${!notification.is_read ? 'text-foreground' : 'text-slate-700'}`}>
                      {notification.title}
                    </p>
                    {!notification.is_read && (
                      <span className="inline-block w-2 h-2 rounded-full bg-primary shrink-0"></span>
                    )}
                  </div>
                  <p className="text-sm text-muted mb-2 leading-relaxed max-w-3xl">
                    {notification.content}
                  </p>
                  <p className="text-xs font-semibold text-slate-400">
                    {formatDistanceToNow(notification.created_at)}
                  </p>
                </div>
                
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteNotification(notification.id);
                  }}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                  title="Delete notification"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
