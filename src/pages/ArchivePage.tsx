import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Building2, Calendar, Search, Filter, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getSharedProjects } from '../services/archive.service';
import type { SharedProject, Department } from '../types';

export const ArchivePage: React.FC = () => {
  const [projects, setProjects] = useState<SharedProject[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDept, setFilterDept] = useState<string>('all');

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [projectsData, deptRes] = await Promise.all([
          getSharedProjects(),
          supabase.from('departments').select('*').order('name'),
        ]);
        setProjects(projectsData);
        if (deptRes.data) setDepartments(deptRes.data as Department[]);
      } catch (err) {
        console.error('Error fetching archive:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredProjects = projects.filter(p => {
    const matchesSearch = !searchQuery || 
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.summary || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = filterDept === 'all' || p.department_id === filterDept;
    return matchesSearch && matchesDept;
  });

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="w-48 h-8 bg-slate-100 rounded animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white border border-border rounded-xl p-6 space-y-3 animate-pulse">
              <div className="w-20 h-5 bg-slate-100 rounded"></div>
              <div className="w-full h-6 bg-slate-100 rounded"></div>
              <div className="w-3/4 h-4 bg-slate-50 rounded"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 text-amber-600 mb-2">
          <Trophy className="w-6 h-6" />
          <h1 className="text-2xl font-bold text-slate-900">University Project Archive</h1>
        </div>
        <p className="text-sm text-muted">
          Explore completed and shared student projects from across all departments.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search projects..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="form-input pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={filterDept}
            onChange={e => setFilterDept(e.target.value)}
            className="form-input w-auto py-2 text-xs cursor-pointer"
          >
            <option value="all">All Departments</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
            ))}
          </select>
        </div>
        <span className="text-xs text-muted font-semibold">{filteredProjects.length} projects</span>
      </div>

      {/* Project Grid */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white border border-border rounded-xl p-16 text-center shadow-sm">
          <Sparkles className="w-12 h-12 text-slate-200 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-foreground">No Shared Projects Yet</h3>
          <p className="text-sm text-muted mt-2 max-w-md mx-auto">
            When department groups complete their projects and the Super Admin shares them,
            they'll appear here for the entire university to explore.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map(project => (
            <Link
              key={project.id}
              to={`/archive/${project.id}`}
              className="group bg-white border border-border rounded-xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden"
            >
              {/* Color Bar */}
              <div className="h-1.5 bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400"></div>

              <div className="p-6 space-y-4">
                {/* Department Badge */}
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                    <Building2 className="w-3 h-3" />
                    {project.department?.code || 'DEPT'}
                  </span>
                  {project.is_featured && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-100">
                      <Sparkles className="w-3 h-3" /> Featured
                    </span>
                  )}
                </div>

                {/* Title & Summary */}
                <div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-primary transition-colors line-clamp-2">
                    {project.title}
                  </h3>
                  {project.summary && (
                    <p className="text-xs text-muted mt-2 line-clamp-3 leading-relaxed">{project.summary}</p>
                  )}
                </div>

                {/* Meta */}
                <div className="flex items-center gap-4 text-[10px] text-muted pt-2 border-t border-slate-100">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Shared {new Date(project.shared_at).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-amber-500" />
                    {project.department?.name || 'Department'}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
