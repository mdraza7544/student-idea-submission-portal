import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Profile, Message, Group, GroupMember } from '../types';
import { 
  Send, 
  Search, 
  MessageSquare, 
  User, 
  X, 
  MessageSquarePlus,
  Loader2,
  Users
} from 'lucide-react';

interface Thread {
  classmate: Profile;
  lastMessage: Message | null;
  unreadCount: number;
}

interface GroupThread {
  group: Group;
  lastMessage: Message | null;
  unreadCount: number;
}

type ActiveChat = { type: 'dm', target: Profile } | { type: 'group', target: Group };

export const MessagesPage: React.FC = () => {
  const { user, profile } = useAuth();
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Directory & list states
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  
  const [dmThreads, setDmThreads] = useState<Thread[]>([]);
  const [groupThreads, setGroupThreads] = useState<GroupThread[]>([]);
  
  const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  
  // UI Control states
  const [sidebarTab, setSidebarTab] = useState<'dms' | 'groups'>('dms');
  const [messagesLoading, setMessagesLoading] = useState<boolean>(false);
  const [inputVal, setInputVal] = useState<string>('');
  const [searchVal, setSearchVal] = useState<string>('');
  const [showNewChatModal, setShowNewChatModal] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);

  // 1. Fetch Allowable Profiles & Groups
  const fetchDirectories = async () => {
    if (!user || !profile) return;
    try {
      // Fetch all profiles
      const { data: allProfilesData, error: pError } = await supabase.from('profiles').select('*');
      if (pError) throw pError;
      const allProfiles = allProfilesData as Profile[];

      // Fetch group memberships
      const { data: allMembersData, error: mError } = await supabase.from('group_members').select('*');
      if (mError) throw mError;
      const allMembers = allMembersData as GroupMember[];

      let allowedIds = new Set<string>();

      if (profile.role === 'super_admin') {
        allProfiles.filter(p => p.role === 'hod' || p.role === 'faculty').forEach(p => allowedIds.add(p.id));
      } else if (profile.role === 'hod') {
        allProfiles.filter(p => 
          p.role === 'super_admin' || 
          ((p.role === 'member' || p.role === 'faculty') && p.department_id === profile.department_id)
        ).forEach(p => allowedIds.add(p.id));
      } else if (profile.role === 'faculty') {
        allProfiles.filter(p => 
          p.role === 'super_admin' || 
          ((p.role === 'member' || p.role === 'hod') && p.department_id === profile.department_id)
        ).forEach(p => allowedIds.add(p.id));
        
        // Faculty can also message anyone in their groups
        const myMemberships = allMembers.filter(gm => gm.profile_id === profile.id);
        const myGroupIds = myMemberships.map(gm => gm.group_id);
        allMembers.filter(gm => myGroupIds.includes(gm.group_id)).forEach(peer => allowedIds.add(peer.profile_id));
      } else {
        // member
        const hodAndFacultyIds = allProfiles.filter(p => 
          (p.role === 'hod' || p.role === 'faculty') && p.department_id === profile.department_id
        ).map(p => p.id);
        hodAndFacultyIds.forEach(id => allowedIds.add(id));

        const myMemberships = allMembers.filter(gm => gm.profile_id === profile.id);
        const myGroupIds = myMemberships.map(gm => gm.group_id);
        
        const isGroupAdmin = myMemberships.some(gm => gm.role === 'admin');
        if (isGroupAdmin) {
          allProfiles.filter(p => p.role === 'super_admin').forEach(p => allowedIds.add(p.id));
        }

        allMembers.filter(gm => myGroupIds.includes(gm.group_id)).forEach(peer => allowedIds.add(peer.profile_id));
      }

      // Remove self
      allowedIds.delete(user.id);
      
      const filteredProfiles = allProfiles.filter(p => allowedIds.has(p.id));
      setProfiles(filteredProfiles);

      // Fetch groups for the user
      // If HOD, fetch all groups in department (view-only)
      // If Member or Faculty, fetch only joined groups
      let groupQuery = supabase.from('groups').select('*');
      if (profile.role === 'hod') {
        groupQuery = groupQuery.eq('department_id', profile.department_id);
      } else if (profile.role === 'member' || profile.role === 'faculty') {
        const myMemberships = allMembers.filter(gm => gm.profile_id === profile.id);
        const myGroupIds = myMemberships.map(gm => gm.group_id);
        if (myGroupIds.length > 0) {
          groupQuery = groupQuery.in('id', myGroupIds);
        } else {
          // Force empty result
          groupQuery = groupQuery.eq('id', '00000000-0000-0000-0000-000000000000');
        }
      } else if (profile.role === 'super_admin') {
        // Super admin cannot direct communicate with the group
        groupQuery = groupQuery.eq('id', '00000000-0000-0000-0000-000000000000');
      }
      
      const { data: gData, error: gError } = await groupQuery;
      if (gError) throw gError;
      setGroups((gData || []) as Group[]);

    } catch (err) {
      console.error('Error loading directories:', err);
    }
  };

  // 2. Fetch Chat Threads (DMs and Groups)
  const fetchThreads = async (selectTargetId?: string, isGroupTarget?: boolean) => {
    if (!user) return;
    try {
      // Fetch all messages involving the user OR their groups
      const myGroupIds = groups.map(g => g.id);
      
      let msgQuery = supabase.from('messages').select('*');
      
      if (myGroupIds.length > 0) {
        msgQuery = msgQuery.or(`sender_id.eq.${user.id},receiver_id.eq.${user.id},group_id.in.(${myGroupIds.join(',')})`);
      } else {
        msgQuery = msgQuery.or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);
      }
      
      const { data: allMessages, error } = await msgQuery.order('created_at', { ascending: false });
      if (error) throw error;

      // --- DM Threads ---
      const dmMessages = (allMessages || []).filter((m: Message) => !m.group_id);
      const messagesByTeammate: Record<string, Message[]> = {};
      dmMessages.forEach((msg: Message) => {
        const partnerId = msg.sender_id === user.id ? msg.receiver_id! : msg.sender_id;
        if (!messagesByTeammate[partnerId]) messagesByTeammate[partnerId] = [];
        messagesByTeammate[partnerId].push(msg);
      });

      const dmPartners = profiles.filter(p => messagesByTeammate[p.id]);
      const compiledDmThreads: Thread[] = dmPartners.map((partner) => {
        const partnerMsgs = messagesByTeammate[partner.id] || [];
        return {
          classmate: partner,
          lastMessage: partnerMsgs[0] || null,
          unreadCount: partnerMsgs.filter(m => m.receiver_id === user.id && !m.is_read).length
        };
      });

      // Maintain empty thread if starting new chat
      if (selectTargetId && !isGroupTarget && !compiledDmThreads.some(t => t.classmate.id === selectTargetId)) {
        const matchingProfile = profiles.find(p => p.id === selectTargetId);
        if (matchingProfile) {
          compiledDmThreads.unshift({ classmate: matchingProfile, lastMessage: null, unreadCount: 0 });
        }
      }

      compiledDmThreads.sort((a, b) => {
        const aDate = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
        const bDate = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
        return bDate - aDate;
      });
      setDmThreads(compiledDmThreads);

      // --- Group Threads ---
      const groupMsgs = (allMessages || []).filter((m: Message) => m.group_id);
      const msgsByGroup: Record<string, Message[]> = {};
      groupMsgs.forEach((msg: Message) => {
        if (!msgsByGroup[msg.group_id!]) msgsByGroup[msg.group_id!] = [];
        msgsByGroup[msg.group_id!].push(msg);
      });

      const compiledGroupThreads: GroupThread[] = groups.map((g) => {
        const gMsgs = msgsByGroup[g.id] || [];
        return {
          group: g,
          lastMessage: gMsgs[0] || null,
          unreadCount: 0 // Group read receipts can be complex, simplifying to 0 for now
        };
      });

      compiledGroupThreads.sort((a, b) => {
        const aDate = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
        const bDate = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
        return bDate - aDate;
      });
      setGroupThreads(compiledGroupThreads);

      // --- Auto Selection ---
      if (selectTargetId) {
        if (isGroupTarget) {
          const matchingGroup = groups.find(g => g.id === selectTargetId);
          if (matchingGroup) {
            setActiveChat({ type: 'group', target: matchingGroup });
            setSidebarTab('groups');
          }
        } else {
          const matchingProfile = profiles.find(p => p.id === selectTargetId);
          if (matchingProfile) {
            setActiveChat({ type: 'dm', target: matchingProfile });
            setSidebarTab('dms');
          }
        }
      } else if (!activeChat) {
        if (compiledDmThreads.length > 0) {
          setActiveChat({ type: 'dm', target: compiledDmThreads[0].classmate });
          setSidebarTab('dms');
        } else if (compiledGroupThreads.length > 0) {
          setActiveChat({ type: 'group', target: compiledGroupThreads[0].group });
          setSidebarTab('groups');
        }
      }
    } catch (err) {
      console.error('Failed compiling threads:', err);
    }
  };

  // 3. Fetch active conversation messages
  const fetchMessages = async () => {
    if (!user || !activeChat) return;
    try {
      setMessagesLoading(true);

      let query = supabase.from('messages').select('*, sender:profiles(*)').order('created_at', { ascending: true });

      if (activeChat.type === 'dm') {
        const partnerId = activeChat.target.id;
        query = query
          .is('group_id', null)
          .or(`and(sender_id.eq.${user.id},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${user.id})`);
      } else {
        query = query.eq('group_id', activeChat.target.id);
      }

      const { data, error } = await query;
      if (error) throw error;
      setMessages((data || []) as Message[]);

      // Mark received DMs as read
      if (activeChat.type === 'dm') {
        const unreadIds = (data || [])
          .filter((m: Message) => m.receiver_id === user.id && !m.is_read)
          .map((m: Message) => m.id);

        if (unreadIds.length > 0) {
          await supabase.from('messages').update({ is_read: true }).in('id', unreadIds);
        }
      }
    } catch (err) {
      console.error('Error fetching chat messages:', err);
    } finally {
      setMessagesLoading(false);
    }
  };

  useEffect(() => {
    fetchDirectories();
  }, [user]);

  useEffect(() => {
    if (profiles.length > 0 || groups.length > 0) {
      fetchThreads();
    }
  }, [profiles, groups]);

  useEffect(() => {
    if (activeChat) {
      fetchMessages();
    } else {
      setMessages([]);
    }
  }, [activeChat]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 4. Setup Realtime WebSocket Listener
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('messages_realtime_stream')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const newMsg = payload.new as Message;
          // Fetch sender profile for group messages rendering
          if (newMsg.sender_id) {
             const { data: pData } = await supabase.from('profiles').select('*').eq('id', newMsg.sender_id).single();
             if (pData) newMsg.sender = pData;
          }

          let shouldUpdateFeed = false;

          if (activeChat?.type === 'dm' && !newMsg.group_id) {
            const partnerId = activeChat.target.id;
            if ((newMsg.sender_id === user.id && newMsg.receiver_id === partnerId) ||
                (newMsg.sender_id === partnerId && newMsg.receiver_id === user.id)) {
              shouldUpdateFeed = true;
            }
          } else if (activeChat?.type === 'group' && newMsg.group_id === activeChat.target.id) {
            shouldUpdateFeed = true;
          }

          if (shouldUpdateFeed) {
            setMessages((prev) => [...prev, newMsg]);
            if (activeChat?.type === 'dm' && newMsg.receiver_id === user.id) {
              await supabase.from('messages').update({ is_read: true }).eq('id', newMsg.id);
            }
          }

          // Invalidate threads to refresh sidebar
          fetchThreads(activeChat?.target.id, activeChat?.type === 'group');
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, activeChat, groups]);

  // 5. Send message action
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeChat || !inputVal.trim()) return;

    // HOD Read-Only enforcement for Group Chats
    if (activeChat.type === 'group' && profile?.role === 'hod') {
      alert("HODs have read-only access to group chats.");
      return;
    }

    try {
      setSending(true);
      const text = inputVal.trim();
      setInputVal(''); 

      const insertData: any = {
        sender_id: user.id,
        content: text,
        is_read: false
      };

      if (activeChat.type === 'dm') {
        insertData.receiver_id = activeChat.target.id;
      } else {
        insertData.group_id = activeChat.target.id;
      }

      const { error } = await supabase.from('messages').insert(insertData);
      if (error) throw error;
    } catch (err: any) {
      console.error('Failed sending message:', err);
      alert(err.message || 'Failed to dispatch message.');
    } finally {
      setSending(false);
    }
  };

  const startNewDmConversation = (partnerId: string) => {
    setShowNewChatModal(false);
    fetchThreads(partnerId, false);
  };

  const getInitials = (name: string | null) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
  };

  const filteredProfiles = profiles.filter(p => 
    (p.full_name?.toLowerCase().includes(searchVal.toLowerCase()) || 
     p.username?.toLowerCase().includes(searchVal.toLowerCase()))
  );

  return (
    <div className="bg-white border border-border rounded-xl shadow-sm h-[calc(100vh-140px)] flex overflow-hidden">
      {/* Sidebar thread selector */}
      <div className="w-80 border-r border-border flex flex-col justify-between flex-shrink-0 bg-slate-50/40">
        
        {/* Sidebar Header */}
        <div className="p-4 border-b border-border bg-white space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">Messaging</h2>
            <button
              onClick={() => {
                setSearchVal('');
                setShowNewChatModal(true);
              }}
              className="p-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-primary rounded-lg transition-all"
              title="Start New Thread"
            >
              <MessageSquarePlus className="w-4 h-4" />
            </button>
          </div>
          
          <div className="flex border border-slate-200 rounded-lg overflow-hidden bg-slate-100 p-1">
            <button 
              onClick={() => setSidebarTab('dms')}
              className={`flex-1 text-xs font-bold py-1.5 rounded-md transition-all ${sidebarTab === 'dms' ? 'bg-white shadow-sm text-primary' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Direct
            </button>
            <button 
              onClick={() => setSidebarTab('groups')}
              className={`flex-1 text-xs font-bold py-1.5 rounded-md transition-all ${sidebarTab === 'groups' ? 'bg-white shadow-sm text-primary' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Groups
            </button>
          </div>
        </div>

        {/* Thread list */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2 space-y-1">
          {sidebarTab === 'dms' ? (
            dmThreads.length > 0 ? (
              dmThreads.map((thread) => {
                const isActive = activeChat?.type === 'dm' && activeChat.target.id === thread.classmate.id;
                return (
                  <button
                    key={thread.classmate.id}
                    onClick={() => {
                      setActiveChat({ type: 'dm', target: thread.classmate });
                      setSidebarTab('dms');
                    }}
                    className={`w-full flex items-start gap-3 p-3 rounded-lg text-left transition-all ${
                      isActive ? 'bg-primary text-white shadow-sm' : 'hover:bg-slate-100 text-slate-700 bg-white border border-slate-100'
                    }`}
                  >
                    {thread.classmate.avatar_url ? (
                      <img src={thread.classmate.avatar_url} alt="Profile" className="w-10 h-10 rounded-full object-cover border border-slate-200" />
                    ) : (
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 border uppercase ${isActive ? 'bg-white/20 border-white/30 text-white' : 'bg-slate-200 border-slate-350 text-slate-600'}`}>
                        {getInitials(thread.classmate.full_name || thread.classmate.username)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className={`text-xs font-bold truncate ${isActive ? 'text-white' : 'text-slate-950'}`}>
                          {thread.classmate.full_name || thread.classmate.username}
                        </h4>
                        {thread.unreadCount > 0 && (
                          <span className="bg-red-500 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded-full flex-shrink-0">
                            {thread.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className={`text-[11px] truncate mt-0.5 leading-relaxed ${isActive ? 'text-white/80' : 'text-slate-500'}`}>
                        {thread.lastMessage ? thread.lastMessage.content : 'No messages exchanged.'}
                      </p>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs">No Direct Messages.</div>
            )
          ) : (
            groupThreads.length > 0 ? (
              groupThreads.map((thread) => {
                const isActive = activeChat?.type === 'group' && activeChat.target.id === thread.group.id;
                return (
                  <button
                    key={thread.group.id}
                    onClick={() => {
                      setActiveChat({ type: 'group', target: thread.group });
                      setSidebarTab('groups');
                    }}
                    className={`w-full flex items-start gap-3 p-3 rounded-lg text-left transition-all ${
                      isActive ? 'bg-indigo-600 text-white shadow-sm' : 'hover:bg-slate-100 text-slate-700 bg-white border border-slate-100'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 border ${isActive ? 'bg-white/20 border-white/30 text-white' : 'bg-indigo-50 border-indigo-100 text-indigo-600'}`}>
                      <Users className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className={`text-xs font-bold truncate ${isActive ? 'text-white' : 'text-slate-950'}`}>
                        {thread.group.name}
                      </h4>
                      <p className={`text-[11px] truncate mt-0.5 leading-relaxed ${isActive ? 'text-white/80' : 'text-slate-500'}`}>
                        {thread.lastMessage ? thread.lastMessage.content : 'No messages in group.'}
                      </p>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs">No Group Chats available.</div>
            )
          )}
        </div>
      </div>

      {/* Message Feed Canvas */}
      <div className="flex-1 flex flex-col justify-between bg-slate-50/50">
        {activeChat ? (
          <>
            {/* Chat header */}
            <div className="px-6 py-4 bg-white border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                {activeChat.type === 'dm' ? (
                  activeChat.target.avatar_url ? (
                    <img src={activeChat.target.avatar_url} alt="Profile" className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                  ) : (
                    <div className="w-9 h-9 bg-slate-200 text-slate-650 rounded-full flex items-center justify-center font-bold text-xs border border-slate-300 uppercase">
                      {getInitials(activeChat.target.full_name || activeChat.target.username)}
                    </div>
                  )
                ) : (
                  <div className="w-9 h-9 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center font-bold border border-indigo-100">
                    <Users className="w-4 h-4" />
                  </div>
                )}
                <div>
                  <h3 className="text-xs font-bold text-slate-900 leading-none">
                    {activeChat.type === 'dm' ? (activeChat.target.full_name || activeChat.target.username) : activeChat.target.name}
                  </h3>
                  <p className="text-[9px] text-muted mt-1 capitalize leading-none">
                    {activeChat.type === 'dm' ? (activeChat.target.role || 'member') : 'Group Chat'}
                  </p>
                </div>
              </div>
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messagesLoading && messages.length === 0 ? (
                <div className="flex items-center justify-center h-full text-slate-400 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                  <span>Loading messages...</span>
                </div>
              ) : (
                messages.map((msg) => {
                  const isSentByMe = msg.sender_id === user?.id;
                  return (
                    <div key={msg.id} className={`flex ${isSentByMe ? 'justify-end' : 'justify-start'}`}>
                      <div className="flex flex-col max-w-[70%]">
                        {!isSentByMe && activeChat.type === 'group' && (
                          <span className="text-[9px] font-bold text-slate-500 mb-1 ml-1">
                            {msg.sender?.full_name || msg.sender?.username || 'Unknown'}
                          </span>
                        )}
                        <div className={`rounded-xl px-4 py-2.5 text-xs leading-relaxed shadow-sm border ${
                          isSentByMe
                            ? 'bg-primary text-white border-indigo-600 rounded-br-none'
                            : 'bg-white text-slate-800 border-slate-200 rounded-bl-none'
                        }`}>
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                          <span className={`text-[9px] block text-right mt-1 font-medium ${isSentByMe ? 'text-white/70' : 'text-slate-400'}`}>
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Input Box Footer */}
            <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-border flex items-center gap-3">
              <input
                type="text"
                placeholder={activeChat.type === 'group' && profile?.role === 'hod' ? "HODs have read-only access to group chats..." : "Type your message here..."}
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                disabled={activeChat.type === 'group' && profile?.role === 'hod'}
                className="form-input flex-1 h-10 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
              />
              <button
                type="submit"
                disabled={sending || !inputVal.trim() || (activeChat.type === 'group' && profile?.role === 'hod')}
                className="btn-primary h-10 w-10 flex items-center justify-center rounded-lg flex-shrink-0 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <MessageSquare className="w-12 h-12 text-slate-300 mb-3" />
            <h3 className="text-sm font-bold text-slate-800">No Chat Selected</h3>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Select a conversation from the sidebar or start a new direct message.
            </p>
          </div>
        )}
      </div>

      {/* New Conversation Modal Backdrop */}
      {showNewChatModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-border w-full max-w-sm rounded-xl shadow-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-border flex items-center justify-between">
              <h2 className="text-xs font-extrabold text-slate-950 uppercase tracking-wide">Start Direct Message</h2>
              <button onClick={() => setShowNewChatModal(false)} className="p-1 hover:bg-slate-200 text-slate-500 rounded-full transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-border bg-slate-50/40">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search allowable classmate..."
                  value={searchVal}
                  onChange={(e) => setSearchVal(e.target.value)}
                  className="form-input pl-9 h-9 text-xs"
                />
              </div>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 p-2">
              {filteredProfiles.length > 0 ? (
                filteredProfiles.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => startNewDmConversation(p.id)}
                    className="w-full flex items-center gap-3 p-2.5 rounded-lg text-left hover:bg-slate-50 transition-colors"
                  >
                    {p.avatar_url ? (
                      <img src={p.avatar_url} alt="Profile" className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                    ) : (
                      <div className="w-9 h-9 bg-slate-100 text-slate-600 rounded-full flex items-center justify-center font-bold text-xs border border-slate-250 uppercase flex-shrink-0">
                        {getInitials(p.full_name || p.username)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900 truncate">{p.full_name || p.username}</h4>
                      <p className="text-[10px] text-muted truncate capitalize mt-0.5">{p.role || 'member'}</p>
                    </div>
                  </button>
                ))
              ) : (
                <div className="py-8 text-center text-slate-400 text-xs flex flex-col items-center">
                  <User className="w-6 h-6 mb-1 text-slate-300" />
                  <span>No users available to message.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default MessagesPage;
