import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import logoNew from '../assets/sirmvit-logo.jpg';
import campusBg from '../assets/campus-bg.jpg';

// Validation Schemas
const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signUpSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  middleName: z.string().optional(),
  lastName: z.string().min(1, 'Last name must be at least 1 character'),
  username: z.string().min(3, 'Username must be at least 3 characters').regex(/^[a-zA-Z0-9_]+$/, 'Alphanumeric and underscores only'),
  usn: z.string().min(3, 'USN must be at least 3 characters').regex(/^[1-9][a-zA-Z]{2}\d{2}[a-zA-Z]{2}\d{3}$/, 'Please enter a valid VTU USN (e.g. 1MV22CS001)'),
  departmentId: z.string().uuid('Please select a department'),
  semester: z.string().min(1, 'Please select a semester'),
  batch: z.string().min(9, 'Please select both start and end years for the batch'),
  courseYear: z.string().min(1, 'Please select a course year'),
  mobileNumber: z.string().min(10, 'Mobile number must be at least 10 digits').regex(/^\+?\d{10,12}$/, 'Please enter a valid mobile number'),
  collegeName: z.string().default('Sir M. Visvesvaraya Institute of Technology'),
  university: z.string().default('Visvesvaraya Technological University (VTU)'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type LoginFormValues = z.infer<typeof loginSchema>;
type SignUpFormValues = z.infer<typeof signUpSchema>;

export const AuthPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [departments, setDepartments] = useState<{ id: string, name: string }[]>([]);
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  // Username status states
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  // USN status states
  const [usnStatus, setUsnStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  // Mobile number status states
  const [mobileStatus, setMobileStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  // Custom Batch Start/End Years
  const [startYear, setStartYear] = useState('');
  const [endYear, setEndYear] = useState('');

  useEffect(() => {
    const fetchDepartments = async () => {
      const { data } = await supabase.from('departments').select('id, name').order('name');
      if (data) setDepartments(data);
    };
    fetchDepartments();
  }, []);

  // Reactively redirect when user becomes authenticated
  useEffect(() => {
    if (!authLoading && user) {
      navigate('/', { replace: true });
    }
  }, [user, authLoading, navigate]);

  const {
    register: registerLogin,
    handleSubmit: handleLoginSubmit,
    formState: { errors: loginErrors },
    reset: resetLoginForm,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const {
    register: registerSignUp,
    handleSubmit: handleSignUpSubmit,
    formState: { errors: signUpErrors },
    reset: resetSignUpForm,
    watch,
    setValue,
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      collegeName: 'Sir M. Visvesvaraya Institute of Technology',
      university: 'Visvesvaraya Technological University (VTU)',
      courseYear: ''
    }
  });

  // Watch fields to trigger debounced availability checks
  const usernameWatch = watch('username');
  const usnWatch = watch('usn');
  const mobileWatch = watch('mobileNumber');

  const checkUsernameAvailability = async (usernameVal: string) => {
    if (!usernameVal || usernameVal.length < 3 || !/^[a-zA-Z0-9_]+$/.test(usernameVal)) {
      setUsernameStatus('idle');
      return;
    }
    setUsernameStatus('checking');
    try {
      const { data, error: queryErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', usernameVal.trim().toLowerCase())
        .maybeSingle();

      if (queryErr) throw queryErr;
      if (data) {
        setUsernameStatus('taken');
      } else {
        setUsernameStatus('available');
      }
    } catch (err) {
      console.error('Error checking username uniqueness:', err);
      setUsernameStatus('idle');
    }
  };

  const checkUsnAvailability = async (usnVal: string) => {
    const usnRegex = /^[1-9][a-zA-Z]{2}\d{2}[a-zA-Z]{2}\d{3}$/;
    if (!usnVal || usnVal.length < 3 || !usnRegex.test(usnVal)) {
      setUsnStatus('idle');
      return;
    }
    setUsnStatus('checking');
    try {
      const { data, error: queryErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('usn', usnVal.trim().toUpperCase())
        .maybeSingle();

      if (queryErr) throw queryErr;
      setUsnStatus(data ? 'taken' : 'available');
    } catch (err) {
      console.error('Error checking USN uniqueness:', err);
      setUsnStatus('idle');
    }
  };

  const checkMobileAvailability = async (mobileVal: string) => {
    const mobileRegex = /^\+?\d{10,12}$/;
    if (!mobileVal || mobileVal.length < 10 || !mobileRegex.test(mobileVal)) {
      setMobileStatus('idle');
      return;
    }
    setMobileStatus('checking');
    try {
      const { data, error: queryErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('mobile_number', mobileVal.trim())
        .maybeSingle();

      if (queryErr) throw queryErr;
      setMobileStatus(data ? 'taken' : 'available');
    } catch (err) {
      console.error('Error checking mobile number uniqueness:', err);
      setMobileStatus('idle');
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (usernameWatch) {
        checkUsernameAvailability(usernameWatch);
      } else {
        setUsernameStatus('idle');
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [usernameWatch]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (usnWatch) {
        checkUsnAvailability(usnWatch);
      } else {
        setUsnStatus('idle');
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [usnWatch]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (mobileWatch) {
        checkMobileAvailability(mobileWatch);
      } else {
        setMobileStatus('idle');
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [mobileWatch]);

  // Sync batch select choices to batch field
  useEffect(() => {
    if (startYear && endYear) {
      setValue('batch', `${startYear}-${endYear}`, { shouldValidate: true });
    } else {
      setValue('batch', '');
    }
  }, [startYear, endYear, setValue]);

  const onLogin = async (data: LoginFormValues) => {
    setLoading(true);
    setError(null);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (signInError) throw signInError;
      setSuccessMessage('Logged in successfully!');
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Failed to sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const onSignUp = async (data: SignUpFormValues) => {
    if (usernameStatus === 'taken') {
      setError('This username is already taken. Please choose another one.');
      return;
    }
    if (usnStatus === 'taken') {
      setError('This USN is already registered. Please enter a valid USN or contact the admin.');
      return;
    }
    if (mobileStatus === 'taken') {
      setError('This mobile number is already registered with another account.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            username: data.username.trim().toLowerCase(),
            full_name: `${data.firstName} ${data.middleName ? data.middleName + ' ' : ''}${data.lastName || ''}`.trim(),
            department_id: data.departmentId,
            first_name: data.firstName,
            middle_name: data.middleName || null,
            last_name: data.lastName || null,
            usn: data.usn.trim().toUpperCase(),
            semester: data.semester,
            batch: data.batch,
            course_year: data.courseYear,
            mobile_number: data.mobileNumber,
            college_name: data.collegeName,
            university: data.university,
            role: 'member'
          }
        }
      });

      if (signUpError) throw signUpError;

      if (authData?.session) {
        setSuccessMessage('Registration successful! You are signed in.');
      } else {
        setSuccessMessage('Registration successful! Please check your email for the confirmation link to activate your account.');
      }
    } catch (err: any) {
      console.error('Registration error:', err);
      setError(err.message || 'Failed to register account.');
    } finally {
      setLoading(false);
    }
  };

  const toggleTab = (tab: 'login' | 'signup') => {
    setError(null);
    setSuccessMessage(null);
    setActiveTab(tab);
    resetLoginForm();
    resetSignUpForm();
    setUsernameStatus('idle');
    setUsnStatus('idle');
    setMobileStatus('idle');
    setStartYear('');
    setEndYear('');
  };
  return (
    <div
      className="min-h-screen bg-cover bg-center flex items-center justify-center p-4 relative overflow-y-auto"
      style={{ backgroundImage: `url(${campusBg})` }}
    >
      {/* Dark semi-transparent overlay with a slight blur to make content readable and pop out */}
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] z-0"></div>

      <div className={`relative z-10 w-full bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-white/20 overflow-hidden transition-all duration-300 ${activeTab === 'signup' ? 'max-w-2xl' : 'max-w-md'} animate-slide-in my-8`}>
        {/* Brand Banner */}
        <div className="bg-slate-900 px-8 py-8 text-center text-white relative">
          {/* Subtle gradient overlays inside the banner */}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 z-0 opacity-90"></div>
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl z-0"></div>
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl z-0"></div>

          <div className="relative z-10 flex flex-col items-center">
            <div className="inline-flex items-center justify-center w-28 h-28 bg-white rounded-full mb-4 shadow-2xl p-1 relative border-4 border-slate-800/80 overflow-hidden">
              <img
                src={logoNew}
                alt="Sir MVIT Logo"
                className="w-full h-full object-contain scale-105"
              />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-200 bg-clip-text text-transparent">
              Sir M. Visvesvaraya Institute of Technology
            </h1>
            <p className="text-xs font-semibold text-indigo-400 mt-1 tracking-wider uppercase">Student Idea Submission Portal</p>

          </div>
        </div>

        {/* Form Container */}
        <div className="p-8">
          {/* Tab buttons */}
          <div className="flex bg-slate-100 rounded-lg p-1 mb-6">
            <button
              onClick={() => toggleTab('login')}
              className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all duration-150 ${activeTab === 'login'
                ? 'bg-white text-foreground shadow-sm'
                : 'text-muted hover:text-foreground'
                }`}
            >
              Sign In
            </button>
            <button
              onClick={() => toggleTab('signup')}
              className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all duration-150 ${activeTab === 'signup'
                ? 'bg-white text-foreground shadow-sm'
                : 'text-muted hover:text-foreground'
                }`}
            >
              Create Account
            </button>
          </div>

          {/* Feedback alerts */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg font-medium">
              {error}
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg font-medium">
              {successMessage}
            </div>
          )}

          {/* Login tab */}
          {activeTab === 'login' ? (
            <form onSubmit={handleLoginSubmit(onLogin)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Email Address</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    placeholder="student@sirmvit.edu"
                    className={`form-input pl-9 ${loginErrors.email ? 'border-red-500' : ''}`}
                    {...registerLogin('email')}
                    disabled={loading}
                  />
                </div>
                {loginErrors.email && (
                  <p className="text-red-500 text-[10px] mt-1 font-medium">{loginErrors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-foreground">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-[11px] font-semibold text-primary hover:text-primary-hover hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    className={`form-input pl-9 pr-10 ${loginErrors.password ? 'border-red-500 focus:ring-red-500/20 focus:border-red-500' : ''}`}
                    {...registerLogin('password')}
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {loginErrors.password && (
                  <p className="text-red-500 text-[10px] mt-1 font-medium">{loginErrors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary py-2.5 mt-2"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            /* Sign Up tab */
            <form onSubmit={handleSignUpSubmit(onSignUp)} className="space-y-4">
              {/* Personal Info Grid */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Personal Information</h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">First Name</label>
                    <input
                      type="text"
                      placeholder="Jane"
                      className={`form-input text-xs ${signUpErrors.firstName ? 'border-red-500' : ''}`}
                      {...registerSignUp('firstName')}
                      disabled={loading}
                    />
                    {signUpErrors.firstName && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.firstName.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Middle Name</label>
                    <input
                      type="text"
                      placeholder="Kumar"
                      className={`form-input text-xs ${signUpErrors.middleName ? 'border-red-500' : ''}`}
                      {...registerSignUp('middleName')}
                      disabled={loading}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Last Name</label>
                    <input
                      type="text"
                      placeholder="Doe"
                      className={`form-input text-xs ${signUpErrors.lastName ? 'border-red-500' : ''}`}
                      {...registerSignUp('lastName')}
                      disabled={loading}
                    />
                    {signUpErrors.lastName && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.lastName.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Username</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="janedoe"
                        className={`form-input text-xs pr-8 ${signUpErrors.username ? 'border-red-500' : ''}`}
                        {...registerSignUp('username')}
                        disabled={loading}
                      />
                      <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        {usernameStatus === 'checking' && (
                          <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                        )}
                        {usernameStatus === 'available' && (
                          <span className="text-emerald-500 text-xs font-bold font-mono">✓</span>
                        )}
                        {usernameStatus === 'taken' && (
                          <span className="text-red-500 text-xs font-bold font-mono">✗</span>
                        )}
                      </span>
                    </div>
                    {usernameStatus === 'taken' && (
                      <p className="text-red-500 text-[9px] mt-0.5 font-semibold">Username already taken</p>
                    )}
                    {signUpErrors.username && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.username.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Email Address</label>
                    <input
                      type="email"
                      placeholder="student@sirmvit.edu"
                      className={`form-input text-xs ${signUpErrors.email ? 'border-red-500' : ''}`}
                      {...registerSignUp('email')}
                      disabled={loading}
                    />
                    {signUpErrors.email && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.email.message}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Academic Info Grid */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Academic Details</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">USN Number</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="e.g. 1MV22CS001"
                        className={`form-input text-xs uppercase font-mono pr-8 ${signUpErrors.usn || usnStatus === 'taken' ? 'border-red-500' : ''}`}
                        {...registerSignUp('usn')}
                        disabled={loading}
                      />
                      <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        {usnStatus === 'checking' && (
                          <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                        )}
                        {usnStatus === 'available' && (
                          <span className="text-emerald-500 text-xs font-bold font-mono">✓</span>
                        )}
                        {usnStatus === 'taken' && (
                          <span className="text-red-500 text-xs font-bold font-mono">✗</span>
                        )}
                      </span>
                    </div>
                    {usnStatus === 'taken' && (
                      <p className="text-red-500 text-[9px] mt-0.5 font-semibold">This USN is already registered</p>
                    )}
                    {signUpErrors.usn && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.usn.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Department</label>
                    <select
                      className={`form-input text-xs ${signUpErrors.departmentId ? 'border-red-500' : ''}`}
                      {...registerSignUp('departmentId')}
                      disabled={loading}
                    >
                      <option value="">Select Department...</option>
                      {departments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                    {signUpErrors.departmentId && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.departmentId.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Batch (Years)</label>
                    <div className="flex gap-2 items-center">
                      <select
                        value={startYear}
                        onChange={(e) => setStartYear(e.target.value)}
                        className="form-input text-xs flex-1 bg-white border border-slate-300 rounded"
                        disabled={loading}
                      >
                        <option value="">Start</option>
                        {Array.from({ length: 11 }, (_, i) => 2020 + i).map(year => (
                          <option key={year} value={year}>{year}</option>
                        ))}
                      </select>
                      <span className="text-slate-400 text-xs">-</span>
                      <select
                        value={endYear}
                        onChange={(e) => setEndYear(e.target.value)}
                        className="form-input text-xs flex-1 bg-white border border-slate-300 rounded"
                        disabled={loading}
                      >
                        <option value="">End</option>
                        {Array.from({ length: 16 }, (_, i) => 2020 + i).map(year => (
                          <option key={year} value={year}>{year}</option>
                        ))}
                      </select>
                    </div>
                    {signUpErrors.batch && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.batch.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Course Year</label>
                    <select
                      className={`form-input text-xs ${signUpErrors.courseYear ? 'border-red-500' : ''}`}
                      {...registerSignUp('courseYear')}
                      disabled={loading}
                    >
                      <option value="">Select Year...</option>
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="5th Year">5th Year</option>
                    </select>
                    {signUpErrors.courseYear && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.courseYear.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Semester</label>
                    <select
                      className={`form-input text-xs ${signUpErrors.semester ? 'border-red-500' : ''}`}
                      {...registerSignUp('semester')}
                      disabled={loading}
                    >
                      <option value="">Select Sem...</option>
                      <option value="1">1st Sem</option>
                      <option value="2">2nd Sem</option>
                      <option value="3">3rd Sem</option>
                      <option value="4">4th Sem</option>
                      <option value="5">5th Sem</option>
                      <option value="6">6th Sem</option>
                      <option value="7">7th Sem</option>
                      <option value="8">8th Sem</option>
                    </select>
                    {signUpErrors.semester && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.semester.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-400 text-[10px]">
                  <div>
                    <span className="font-semibold block text-slate-500 mb-0.5">College Name (Default)</span>
                    <input
                      type="text"
                      className="form-input text-[11px] bg-slate-100 border-slate-200 cursor-not-allowed text-slate-400"
                      value="Sir M. Visvesvaraya Institute of Technology"
                      disabled
                    />
                  </div>
                  <div>
                    <span className="font-semibold block text-slate-500 mb-0.5">University (Default)</span>
                    <input
                      type="text"
                      className="form-input text-[11px] bg-slate-100 border-slate-200 cursor-not-allowed text-slate-400"
                      value="Visvesvaraya Technological University (VTU)"
                      disabled
                    />
                  </div>
                </div>
              </div>

              {/* Mobile OTP Verification Card */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Contact & Verification</h3>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Mobile Number</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="e.g. 9876543210"
                        className={`form-input text-xs pr-8 ${signUpErrors.mobileNumber || mobileStatus === 'taken' ? 'border-red-500' : ''}`}
                        {...registerSignUp('mobileNumber')}
                        disabled={loading}
                      />
                      <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        {mobileStatus === 'checking' && (
                          <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                        )}
                        {mobileStatus === 'available' && (
                          <span className="text-emerald-500 text-xs font-bold font-mono">✓</span>
                        )}
                        {mobileStatus === 'taken' && (
                          <span className="text-red-500 text-xs font-bold font-mono">✗</span>
                        )}
                      </span>
                    </div>
                    {mobileStatus === 'taken' && (
                      <p className="text-red-500 text-[9px] mt-0.5 font-semibold">This mobile number is already registered</p>
                    )}
                    {signUpErrors.mobileNumber && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.mobileNumber.message}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Credentials Card */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Account Credentials</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Password</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="••••••••"
                        className={`form-input pl-9 pr-10 text-xs ${signUpErrors.password ? 'border-red-500' : ''}`}
                        {...registerSignUp('password')}
                        disabled={loading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-foreground"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {signUpErrors.password && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.password.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Confirm Password</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="••••••••"
                        className={`form-input pl-9 pr-10 text-xs ${signUpErrors.confirmPassword ? 'border-red-500' : ''}`}
                        {...registerSignUp('confirmPassword')}
                        disabled={loading}
                      />
                    </div>
                    {signUpErrors.confirmPassword && (
                      <p className="text-red-500 text-[9px] mt-0.5">{signUpErrors.confirmPassword.message}</p>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || usernameStatus === 'taken' || usnStatus === 'taken' || mobileStatus === 'taken'}
                className={`w-full py-2.5 mt-2 rounded-xl text-xs font-bold transition-all ${(usernameStatus === 'taken' || usnStatus === 'taken' || mobileStatus === 'taken')
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300'
                    : 'btn-primary'
                  }`}
              >
                {loading ? 'Registering...' : 'Register Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
