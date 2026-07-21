"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Play, 
  Pause,
  Square, 
  Plus, 
  Trash2, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  XCircle, 
  LogOut, 
  Calendar, 
  FileText, 
  Building,
  Loader2
} from 'lucide-react';

interface Project {
  id: string;
  name: string;
  description?: string;
}

interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EMPLOYEE';
}

interface TimeLog {
  id: string;
  description: string;
  startTime: string;
  endTime: string;
  durationInMinutes: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  project: {
    id: string;
    name: string;
  };
}

export default function Dashboard() {
  const router = useRouter();
  
  // App States
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Live Timer States
  const [timerActive, setTimerActive] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);
  const [timerStartTime, setTimerStartTime] = useState<number | null>(null);
  const [accumulatedSeconds, setAccumulatedSeconds] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showStopModal, setShowStopModal] = useState(false);
  const [liveLogProjectId, setLiveLogProjectId] = useState('');
  const [liveLogDescription, setLiveLogDescription] = useState('');

  // Manual Form States
  const [manualProjectId, setManualProjectId] = useState('');
  const [manualDescription, setManualDescription] = useState('');
  const [manualStartDateTime, setManualStartDateTime] = useState('');
  const [manualEndDateTime, setManualEndDateTime] = useState('');
  const [manualBreakMinutes, setManualBreakMinutes] = useState('0');

  // Load User, Projects, and logs
  const fetchData = useCallback(async () => {
    try {
      // 1. Fetch current user session
      const meRes = await fetch('/api/auth/me');
      if (!meRes.ok) {
        router.push('/login');
        return;
      }
      const userData = await meRes.json();
      setUser(userData);

      // Redirect if admin (middleware guards, but double security check)
      if (userData.role === 'ADMIN') {
        router.push('/admin');
        return;
      }

      // 2. Fetch Projects
      const projRes = await fetch('/api/projects');
      if (projRes.ok) {
        const projData = await projRes.json();
        setProjects(projData);
        if (projData.length > 0) {
          setLiveLogProjectId(projData[0].id);
          setManualProjectId(projData[0].id);
        }
      }

      // 3. Fetch Time Logs
      const logsRes = await fetch('/api/timelogs');
      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setTimeLogs(logsData);
      }
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      setErrorMsg('Failed to load dashboard data. Please try refreshing.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Restore timer state from localStorage on mount
  useEffect(() => {
    const savedStartTime = localStorage.getItem('timer_start_time');
    const savedActive = localStorage.getItem('timer_active');
    const savedPaused = localStorage.getItem('timer_paused');
    const savedAccumulated = localStorage.getItem('timer_accumulated_seconds');
    
    const parsedAccumulated = savedAccumulated ? parseInt(savedAccumulated, 10) : 0;
    setAccumulatedSeconds(parsedAccumulated);

    if (savedActive === 'true' && savedStartTime) {
      const parsedStartTime = parseInt(savedStartTime, 10);
      setTimerActive(true);
      setTimerStartTime(parsedStartTime);
      setElapsedSeconds(parsedAccumulated + Math.floor((Date.now() - parsedStartTime) / 1000));
    } else if (savedPaused === 'true') {
      setTimerPaused(true);
      setElapsedSeconds(parsedAccumulated);
    }
  }, []);

  // Update timer ticks
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (timerActive && timerStartTime) {
      interval = setInterval(() => {
        setElapsedSeconds(accumulatedSeconds + Math.floor((Date.now() - timerStartTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerActive, timerStartTime, accumulatedSeconds]);

  // Start Timer
  const handleStartTimer = () => {
    const startTime = Date.now();
    localStorage.setItem('timer_start_time', startTime.toString());
    localStorage.setItem('timer_active', 'true');
    localStorage.setItem('timer_paused', 'false');
    localStorage.setItem('timer_accumulated_seconds', '0');
    setTimerStartTime(startTime);
    setTimerActive(true);
    setTimerPaused(false);
    setAccumulatedSeconds(0);
    setElapsedSeconds(0);
    setErrorMsg('');
    setSuccessMsg('');
  };

  // Pause Timer
  const handlePauseTimer = () => {
    if (!timerActive || !timerStartTime) return;
    const currentElapsed = accumulatedSeconds + Math.floor((Date.now() - timerStartTime) / 1000);
    
    localStorage.setItem('timer_active', 'false');
    localStorage.setItem('timer_paused', 'true');
    localStorage.setItem('timer_accumulated_seconds', currentElapsed.toString());
    localStorage.removeItem('timer_start_time');
    
    setAccumulatedSeconds(currentElapsed);
    setElapsedSeconds(currentElapsed);
    setTimerActive(false);
    setTimerPaused(true);
    setTimerStartTime(null);
  };

  // Resume Timer
  const handleResumeTimer = () => {
    const startTime = Date.now();
    localStorage.setItem('timer_start_time', startTime.toString());
    localStorage.setItem('timer_active', 'true');
    localStorage.setItem('timer_paused', 'false');
    
    setTimerStartTime(startTime);
    setTimerActive(true);
    setTimerPaused(false);
  };

  // Stop Timer (Open dialog)
  const handleStopTimer = () => {
    setShowStopModal(true);
  };

  // Cancel Stopping Timer
  const handleCancelStop = () => {
    setShowStopModal(false);
  };

  // Save Live Timer Log
  const handleSubmitLiveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (elapsedSeconds <= 0) return;
    if (!liveLogProjectId) {
      setErrorMsg('Please select a project');
      return;
    }
    if (!liveLogDescription.trim()) {
      setErrorMsg('Please enter a description');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const endTime = Date.now();
      const calculatedStartTime = endTime - (elapsedSeconds * 1000);
      
      const res = await fetch('/api/timelogs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: liveLogProjectId,
          description: liveLogDescription,
          startTime: new Date(calculatedStartTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          isLive: true, // Live logs are approved instantly
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to save time log');
      }

      // Reset timer
      localStorage.removeItem('timer_start_time');
      localStorage.removeItem('timer_active');
      localStorage.removeItem('timer_paused');
      localStorage.removeItem('timer_accumulated_seconds');
      setTimerActive(false);
      setTimerPaused(false);
      setTimerStartTime(null);
      setAccumulatedSeconds(0);
      setElapsedSeconds(0);
      setLiveLogDescription('');
      setShowStopModal(false);
      setSuccessMsg('Live timer log successfully recorded and approved!');
      
      // Refresh logs list
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while saving the time log');
    } finally {
      setSubmitting(false);
    }
  };

  // Save Manual Time Log
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!manualProjectId) {
      setErrorMsg('Please select a project');
      return;
    }
    if (!manualDescription.trim()) {
      setErrorMsg('Please enter a description');
      return;
    }
    if (!manualStartDateTime || !manualEndDateTime) {
      setErrorMsg('Please complete both start and end date/time fields');
      return;
    }

    const startDateTime = new Date(manualStartDateTime);
    const endDateTime = new Date(manualEndDateTime);

    if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
      setErrorMsg('Invalid date or time entry');
      return;
    }

    if (endDateTime <= startDateTime) {
      setErrorMsg('End date/time must be later than start date/time');
      return;
    }

    // Validate break minutes
    const rawMinutes = Math.round((endDateTime.getTime() - startDateTime.getTime()) / 60000);
    const breakMin = parseInt(manualBreakMinutes || '0', 10);
    if (isNaN(breakMin) || breakMin < 0) {
      setErrorMsg('Break minutes must be a positive number');
      return;
    }
    if (breakMin >= rawMinutes) {
      setErrorMsg('Break time cannot exceed or equal total work time');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/timelogs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: manualProjectId,
          description: manualDescription,
          startTime: startDateTime.toISOString(),
          endTime: endDateTime.toISOString(),
          breakMinutes: breakMin,
          isLive: false, // Manual logs require admin approval (PENDING)
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to submit manual log');
      }

      setManualDescription('');
      setManualStartDateTime('');
      setManualEndDateTime('');
      setManualBreakMinutes('0');
      setSuccessMsg('Manual time log submitted for admin approval!');
      
      // Refresh logs
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit manual log');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete PENDING Time Log
  const handleDeleteLog = async (id: string) => {
    if (!confirm('Are you sure you want to delete this pending time log?')) return;
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch(`/api/timelogs/${id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to delete time log');
      }

      setSuccessMsg('Time log deleted successfully');
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete time log');
    }
  };

  // Logout Handler
  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        // Clear local storage timer
        localStorage.removeItem('timer_start_time');
        localStorage.removeItem('timer_active');
        router.push('/login');
      }
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  // Time format helper
  const formatTimeDisplay = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    
    return [
      hrs.toString().padStart(2, '0'),
      mins.toString().padStart(2, '0'),
      secs.toString().padStart(2, '0')
    ].join(':');
  };

  // Duration display helper
  const formatDuration = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0) {
      return `${hrs}h ${mins}m`;
    }
    return `${mins}m`;
  };

  // Date and Time formatters
  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatClockTime = (dateString: string) => {
    const d = new Date(dateString);
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          <p className="text-sm text-slate-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100 font-sans pb-12">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-slate-950/60 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <Clock className="h-5 w-5 text-white" />
            </div>
            <span className="font-semibold text-lg tracking-wider bg-gradient-to-r from-white to-indigo-300 bg-clip-text text-transparent">
              TimeFlow
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-sm font-medium text-slate-200">{user?.name}</span>
              <span className="text-xs text-slate-400">Employee</span>
            </div>
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 bg-slate-800 hover:bg-red-950/40 hover:text-red-400 transition-all px-3.5 py-1.5 rounded-lg border border-slate-700 hover:border-red-900 text-sm font-medium"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        
        {/* Notifications */}
        {errorMsg && (
          <div className="mb-6 flex items-center gap-3 bg-red-950/40 border border-red-900/60 text-red-300 p-4 rounded-xl">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p className="text-sm">{errorMsg}</p>
          </div>
        )}
        {successMsg && (
          <div className="mb-6 flex items-center gap-3 bg-emerald-950/40 border border-emerald-900/60 text-emerald-300 p-4 rounded-xl">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <p className="text-sm">{successMsg}</p>
          </div>
        )}

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* LEFT COLUMN: Controls */}
          <div className="lg:col-span-1 flex flex-col gap-8">
            
            {/* Live Timer Component */}
            <div className="relative overflow-hidden bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 p-6 rounded-2xl shadow-xl">
              {/* Glowing active background */}
              {timerActive && (
                <div className="absolute inset-0 bg-indigo-500/5 animate-pulse pointer-events-none" />
              )}
              
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-medium uppercase tracking-wider text-slate-400">Live Work Timer</h2>
                {timerActive ? (
                  <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-800 animate-pulse">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Tracking
                  </span>
                ) : timerPaused ? (
                  <span className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-800 animate-pulse">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    Paused
                  </span>
                ) : (
                  <span className="text-xs text-slate-500 font-medium">Idle</span>
                )}
              </div>

              {/* Display Clock */}
              <div className="flex flex-col items-center py-6">
                <span className="text-5xl font-mono tracking-widest text-slate-100 font-bold bg-slate-900 border border-slate-800 px-6 py-4 rounded-xl shadow-inner min-w-[240px] text-center">
                  {formatTimeDisplay(elapsedSeconds)}
                </span>
                {timerActive && timerStartTime && (
                  <span className="text-xs text-slate-500 mt-3 flex items-center gap-1">
                    Started at {new Date(timerStartTime).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                  </span>
                )}
                {timerPaused && (
                  <span className="text-xs text-slate-505 mt-3 flex items-center gap-1 text-amber-400 font-medium animate-pulse">
                    Session Paused
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-4">
                {!timerActive && !timerPaused ? (
                  <button
                    onClick={handleStartTimer}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-indigo-500/20 cursor-pointer"
                  >
                    <Play className="h-5 w-5 fill-white text-indigo-650" />
                    Start Live Log
                  </button>
                ) : timerActive ? (
                  <div className="flex gap-4">
                    <button
                      onClick={handlePauseTimer}
                      className="flex-1 flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white font-semibold py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-amber-500/20 cursor-pointer"
                    >
                      <Pause className="h-5 w-5 fill-white text-amber-600" />
                      Pause
                    </button>
                    <button
                      onClick={handleStopTimer}
                      className="flex-1 flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-semibold py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-rose-500/20 cursor-pointer"
                    >
                      <Square className="h-5 w-5 fill-white text-rose-650" />
                      Stop & Save
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-4">
                    <button
                      onClick={handleResumeTimer}
                      className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-indigo-500/20 cursor-pointer"
                    >
                      <Play className="h-5 w-5 fill-white text-indigo-600" />
                      Resume
                    </button>
                    <button
                      onClick={handleStopTimer}
                      className="flex-1 flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-semibold py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-rose-500/20 cursor-pointer"
                    >
                      <Square className="h-5 w-5 fill-white text-rose-650" />
                      Stop & Save
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Manual Log Form */}
            <div className="bg-slate-900/60 border border-slate-800/80 p-6 rounded-2xl shadow-xl backdrop-blur-sm">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Plus className="h-5 w-5 text-indigo-400" />
                Log Past Hours
              </h2>
              
              <form onSubmit={handleManualSubmit} className="space-y-4">
                {/* Project Selection */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Project / Restaurant
                  </label>
                  <select
                    value={manualProjectId}
                    onChange={(e) => setManualProjectId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                    disabled={projects.length === 0}
                  >
                    {projects.length === 0 ? (
                      <option>No projects available</option>
                    ) : (
                      projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    What did you work on?
                  </label>
                  <input
                    type="text"
                    value={manualDescription}
                    onChange={(e) => setManualDescription(e.target.value)}
                    placeholder="e.g. Prep kitchen stations, audited inventory"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Start & End Date/Times */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Start Date & Time
                    </label>
                    <input
                      type="datetime-local"
                      value={manualStartDateTime}
                      onChange={(e) => setManualStartDateTime(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      End Date & Time
                    </label>
                    <input
                      type="datetime-local"
                      value={manualEndDateTime}
                      onChange={(e) => setManualEndDateTime(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                </div>

                {/* Break Time (Minutes) */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Break Time (Minutes)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={manualBreakMinutes}
                    onChange={(e) => setManualBreakMinutes(e.target.value)}
                    placeholder="e.g. 30"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Submit Manual Log */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 active:bg-slate-900 border border-slate-700 hover:border-slate-600 font-semibold py-2.5 px-4 rounded-xl transition-all"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Calendar className="h-4 w-4 text-indigo-400" />
                      Submit Manual Log
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT COLUMN: Recent Logs */}
          <div className="lg:col-span-2">
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl shadow-xl backdrop-blur-sm p-6 h-full flex flex-col">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <FileText className="h-5 w-5 text-indigo-400" />
                  Recent Activity (This Week)
                </h2>
                <span className="text-xs text-slate-400">{timeLogs.length} entries</span>
              </div>

              {timeLogs.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 py-16">
                  <Clock className="h-10 w-10 text-slate-700 mb-2" />
                  <p className="text-sm">No hours logged yet this week.</p>
                  <p className="text-xs text-slate-600">Start the Live Timer or submit a manual entry.</p>
                </div>
              ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-xs font-semibold">
                        <th className="pb-3 pr-4">Project</th>
                        <th className="pb-3 pr-4">Description</th>
                        <th className="pb-3 pr-4">Date & Time</th>
                        <th className="pb-3 pr-4">Duration</th>
                        <th className="pb-3 pr-4">Status</th>
                        <th className="pb-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40">
                      {timeLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-800/20 group">
                          {/* Project */}
                          <td className="py-4 pr-4 font-medium text-slate-200 flex items-center gap-1.5">
                            <Building className="h-3.5 w-3.5 text-slate-500" />
                            {log.project.name}
                          </td>
                          
                          {/* Description */}
                          <td className="py-4 pr-4 text-slate-300 max-w-[200px] truncate" title={log.description}>
                            {log.description}
                          </td>
                          
                          {/* Time */}
                          <td className="py-4 pr-4 text-slate-400">
                            <div>{formatDate(log.startTime)}</div>
                            <div className="text-xs text-slate-500">
                              {formatClockTime(log.startTime)} - {formatClockTime(log.endTime)}
                            </div>
                          </td>
                          
                          {/* Duration */}
                          <td className="py-4 pr-4 font-mono text-slate-300">
                            {formatDuration(log.durationInMinutes)}
                          </td>
                          
                          {/* Status Badge */}
                          <td className="py-4 pr-4">
                            {log.status === 'APPROVED' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-900/60 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="h-3 w-3" />
                                Approved
                              </span>
                            )}
                            {log.status === 'PENDING' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 bg-amber-950/60 border border-amber-900/60 px-2 py-0.5 rounded-full">
                                <AlertCircle className="h-3 w-3 animate-pulse" />
                                Pending
                              </span>
                            )}
                            {log.status === 'REJECTED' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 bg-rose-950/60 border border-rose-900/60 px-2 py-0.5 rounded-full">
                                <XCircle className="h-3 w-3" />
                                Rejected
                              </span>
                            )}
                          </td>
                          
                          {/* Actions */}
                          <td className="py-4 text-right">
                            {log.status === 'PENDING' ? (
                              <button
                                onClick={() => handleDeleteLog(log.id)}
                                className="text-slate-500 hover:text-rose-400 p-1.5 hover:bg-slate-800 rounded-lg transition-all"
                                title="Delete Log"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            ) : (
                              <span className="text-xs text-slate-600 italic">Locked</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

        </div>
      </main>

      {/* STOP TIMER MODAL */}
      {showStopModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-2xl shadow-2xl p-6 relative">
            <h3 className="text-xl font-bold text-slate-100 mb-2">Save Work Session</h3>
            <p className="text-sm text-slate-400 mb-6">
              You tracked <span className="font-mono text-indigo-400 font-bold">{formatTimeDisplay(elapsedSeconds)}</span>. Please classify your activity to save this session.
            </p>

            <form onSubmit={handleSubmitLiveLog} className="space-y-4">
              {/* Project select */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Project / Restaurant
                </label>
                <select
                  value={liveLogProjectId}
                  onChange={(e) => setLiveLogProjectId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 animate-none"
                  disabled={projects.length === 0}
                >
                  {projects.length === 0 ? (
                    <option>No projects available</option>
                  ) : (
                    projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Activity Description
                </label>
                <textarea
                  value={liveLogDescription}
                  onChange={(e) => setLiveLogDescription(e.target.value)}
                  placeholder="e.g. Serviced tables, completed evening inventory checklist"
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
                  required
                />
              </div>

              {/* Action buttons */}
              <div className="flex gap-4 mt-6">
                <button
                  type="button"
                  onClick={handleCancelStop}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 rounded-xl border border-slate-700 hover:border-slate-600 transition-all text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 rounded-xl transition-all text-sm shadow-lg hover:shadow-indigo-500/20"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin mx-auto" />
                  ) : (
                    'Save Session'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
