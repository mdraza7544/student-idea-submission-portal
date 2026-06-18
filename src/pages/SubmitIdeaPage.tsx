import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { 
  Tag, 
  X, 
  Users, 
  Send,
  Save,
  BookOpen
} from 'lucide-react';
import type { Group } from '../types';

const ideaFormSchema = z.object({
  title: z.string()
    .min(5, 'Title must be at least 5 characters')
    .max(100, 'Title must be less than 100 characters'),
  description: z.string()
    .min(10, 'Card summary must be at least 10 characters')
    .max(300, 'Card summary must be less than 300 characters'),
  content: z.string()
    .min(20, 'Full proposal content must be at least 20 characters'),
  groupId: z.string().optional(),
  type: z.enum(['individual', 'faculty_project']).default('individual'),
  facultyId: z.string().optional(),
});

type IdeaFormValues = z.infer<typeof ideaFormSchema>;

export const SubmitIdeaPage: React.FC = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  
  const [groups, setGroups] = useState<Group[]>([]);
  const [faculties, setFaculties] = useState<any[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<IdeaFormValues>({
    resolver: zodResolver(ideaFormSchema),
    defaultValues: {
      title: '',
      description: '',
      content: '',
      groupId: '',
      type: 'individual',
      facultyId: '',
    }
  });

  const selectedType = watch('type');

  // Fetch student's joined groups to link if needed
  useEffect(() => {
    const fetchUserGroups = async () => {
      if (!user) return;
      try {
        const { data, error } = await supabase
          .from('group_members')
          .select('group:groups(*)')
          .eq('profile_id', user.id);

        if (error) throw error;
        
        if (data) {
          const formatted = data
            .map((item: any) => item.group)
            .filter((g): g is Group => g !== null);
          setGroups(formatted);
        }
      } catch (err) {
        console.error('Error fetching student groups:', err);
      }
    };

    fetchUserGroups();
  }, [user]);

  useEffect(() => {
    const fetchFaculties = async () => {
      if (!user) return;
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, username')
          .eq('role', 'faculty'); // Add department filter if RLS doesn't handle it
        if (error) throw error;
        setFaculties(data || []);
      } catch (err) {
        console.error('Error fetching faculty list:', err);
      }
    };
    fetchFaculties();
  }, [user]);

  // Handle dynamic tag entry
  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleanTag = tagInput.trim().toLowerCase().replace(/[^a-zA-Z0-9]/g, '');
      if (cleanTag && !tags.includes(cleanTag)) {
        if (tags.length >= 6) {
          setErrorMsg('You can add a maximum of 6 tags.');
          return;
        }
        setTags([...tags, cleanTag]);
        setTagInput('');
        setErrorMsg(null);
      }
    }
  };

  const handleRemoveTag = (indexToRemove: number) => {
    setTags(tags.filter((_, idx) => idx !== indexToRemove));
  };

  const onSubmitForm = async (values: IdeaFormValues, status: 'draft' | 'published') => {
    if (!user) {
      setErrorMsg('You must be logged in to submit ideas.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg(null);

      let finalStatus = status === 'draft' ? 'draft' : 'pending_hod';
      if (status === 'published' && values.type === 'faculty_project') {
        finalStatus = 'pending_faculty';
      }

      let finalType = values.type;
      let finalFacultyId = values.type === 'faculty_project' ? values.facultyId : null;

      if (profile?.role === 'faculty') {
        finalType = 'faculty_project';
        finalFacultyId = user.id;
        if (status === 'published') {
          finalStatus = 'published'; // Faculty ideas are directly published
        }
      } else if (values.type === 'faculty_project' && !values.facultyId && status === 'published') {
        setErrorMsg('Please select a faculty member for this project.');
        setSubmitting(false);
        return;
      }

      const ideaPayload = {
        title: values.title.trim(),
        description: values.description.trim(),
        content: values.content.trim(),
        author_id: user.id,
        status: finalStatus,
        tags: tags,
        group_id: values.groupId || null,
        type: finalType,
        faculty_id: finalFacultyId,
      };

      const { error } = await supabase
        .from('ideas')
        .insert(ideaPayload);

      if (error) throw error;

      // Navigate to personal ideas dashboard on successful insertion
      navigate('/my-ideas');
    } catch (err: any) {
      console.error('Failed to submit idea:', err);
      setErrorMsg(err.message || 'An unexpected error occurred while saving the idea.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 leading-tight">Submit New Idea</h1>
        <p className="text-xs text-muted mt-0.5 leading-relaxed">
          Formulate and share your project designs, research theories, or campus solutions with classmates.
        </p>
      </div>

      {/* Main Form Panel */}
      <div className="bg-white border border-border rounded-xl p-6 md:p-8 shadow-sm">
        <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
          {errorMsg && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-600 rounded-lg text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* Submission Type (Hide for Faculty) */}
          {profile?.role !== 'faculty' && (
            <div className="space-y-1.5 border-b border-border pb-6 mb-6">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                Submission Type <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                <label className={`relative flex items-center justify-center gap-2 p-4 border rounded-xl cursor-pointer transition-all ${
                  selectedType === 'individual' 
                    ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary' 
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}>
                  <input type="radio" value="individual" {...register('type')} className="sr-only" />
                  <BookOpen className="w-5 h-5" />
                  <span className="font-bold text-sm">Individual Idea</span>
                  <p className="text-[9px] absolute bottom-1 text-center font-medium opacity-80">Directly to HOD</p>
                </label>

                <label className={`relative flex items-center justify-center gap-2 p-4 border rounded-xl cursor-pointer transition-all ${
                  selectedType === 'faculty_project' 
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600' 
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}>
                  <input type="radio" value="faculty_project" {...register('type')} className="sr-only" />
                  <Users className="w-5 h-5" />
                  <span className="font-bold text-sm">Faculty Project</span>
                  <p className="text-[9px] absolute bottom-1 text-center font-medium opacity-80">Via Faculty Member</p>
                </label>
              </div>
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Idea Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Smart IoT Plant Watering Module"
              {...register('title')}
              className={`form-input h-10 ${errors.title ? 'border-red-300 focus:ring-red-500/10 focus:border-red-500' : ''}`}
            />
            {errors.title && (
              <p className="text-[11px] text-red-500 font-semibold">{errors.title.message}</p>
            )}
          </div>

          {/* Card Summary (Truncated description) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Card Summary <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder="A short, catchy summary shown on feed preview cards (10-300 chars)."
              {...register('description')}
              className={`form-input h-10 ${errors.description ? 'border-red-300 focus:ring-red-500/10 focus:border-red-500' : ''}`}
            />
            {errors.description && (
              <p className="text-[11px] text-red-500 font-semibold">{errors.description.message}</p>
            )}
          </div>

          {/* Link to Collaboration Group */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>Link to Group (Optional)</span>
            </label>
            <select
              {...register('groupId')}
              className="form-input h-10 appearance-none bg-no-repeat bg-right"
              style={{ backgroundImage: `url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none'%3E%3Cpath d='M7 9l3 3 3-3' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`, paddingRight: '2.5rem' }}
            >
              <option value="">Independent Idea (Not linked to any group)</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-muted">
              Select one of your collaboration groups to assign this idea's development to that team.
            </p>
          </div>

          {/* Faculty Selection (Only if type = faculty_project) */}
          {selectedType === 'faculty_project' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                Assign to Faculty Member <span className="text-red-500">*</span>
              </label>
              <select
                {...register('facultyId')}
                className="form-input h-10 appearance-none bg-no-repeat bg-right"
                style={{ backgroundImage: `url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none'%3E%3Cpath d='M7 9l3 3 3-3' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`, paddingRight: '2.5rem' }}
              >
                <option value="">Select a Faculty Member</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.full_name || f.username}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-muted">
                Your project will be sent to this faculty member for initial review and approval.
              </p>
            </div>
          )}

          {/* Dynamic Tags Input Builder */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-slate-500" />
              <span>Hashtag Tags (Max 6)</span>
            </label>
            <input
              type="text"
              placeholder="Type tag (e.g. AI) and press Enter or comma..."
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              className="form-input h-10"
            />
            {/* Tag Chips Row */}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1.5">
                {tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-full text-xs font-bold"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(idx)}
                      className="p-0.5 hover:bg-indigo-100 text-indigo-600 rounded-full transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-[10px] text-muted">
              Tags help other students find your idea. Alphanumeric characters only.
            </p>
          </div>

          {/* Full Detailed Content Editor */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Detailed Proposal Content <span className="text-red-500">*</span>
            </label>
            <textarea
              placeholder="Provide a deep technical breakdown of the concept, including research parameters, hardware components, or web tech stacks..."
              rows={8}
              {...register('content')}
              className={`form-input py-3 min-h-[160px] leading-relaxed resize-y ${errors.content ? 'border-red-300 focus:ring-red-500/10 focus:border-red-500' : ''}`}
            ></textarea>
            {errors.content && (
              <p className="text-[11px] text-red-500 font-semibold">{errors.content.message}</p>
            )}
          </div>

          {/* Action Buttons Row */}
          <div className="border-t border-border pt-6 flex flex-col sm:flex-row justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit((data) => onSubmitForm(data, 'draft'))}
              className="btn-secondary h-11 px-5 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>Save as Draft</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit((data) => onSubmitForm(data, 'published'))}
              className="btn-primary h-11 px-6 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>Publish Idea</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
export default SubmitIdeaPage;
