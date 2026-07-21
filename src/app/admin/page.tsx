"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  LogOut,
  Users,
  Building,
  TrendingUp,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Search,
  Check,
  X,
  Plus,
  Trash2
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

interface Project {
  id: string;
  name: string;
  description?: string;
}

interface Employee {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EMPLOYEE';
  targetHoursPerMonth: number;
}

interface TimeLog {
  id: string;
  description: string;
  startTime: string;
  endTime: string;
  durationInMinutes: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  projectId: string;
  userId: string;
  project: {
    id: string;
    name: string;
  };
  user: {
    id: string;
    name: string;
    email: string;
  };
}

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

export default function AdminDashboard() {
  const router = useRouter();

  // App states
  const [adminUser, setAdminUser] = useState<any>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refetching, setRefetching] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null); // tracks log ID being approved/rejected
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // UI state
  const [mounted, setMounted] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Project creation states
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [creatingProject, setCreatingProject] = useState(false);

  // View Log History & Delete states
  const [viewLogsEmployee, setViewLogsEmployee] = useState<Employee | null>(null);
  const [deleteLogLoading, setDeleteLogLoading] = useState<string | null>(null);

  // Click-to-Expand Description states
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});
  const toggleExpandLog = (id: string) => {
    setExpandedLogIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Fetch all admin statistics and records
  const loadAdminData = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefetching(true);
    
    setErrorMsg('');
    try {
      // 1. Fetch current session
      const meRes = await fetch('/api/auth/me');
      if (!meRes.ok) {
        router.push('/login');
        return;
      }
      const meData = await meRes.json();
      setAdminUser(meData);

      if (meData.role !== 'ADMIN') {
        router.push('/dashboard');
        return;
      }

      // 2. Fetch Employees
      const empRes = await fetch('/api/admin/employees');
      if (empRes.ok) {
        const empData = await empRes.json();
        setEmployees(empData);
      }

      // 3. Fetch Projects
      const projRes = await fetch('/api/projects');
      if (projRes.ok) {
        const projData = await projRes.json();
        setProjects(projData);
      }

      // 4. Fetch All Time Logs (Admins get all logs)
      const logsRes = await fetch('/api/timelogs');
      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setTimeLogs(logsData);
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
      setErrorMsg('Failed to refresh metrics. Please try again.');
    } finally {
      setLoading(false);
      setRefetching(false);
    }
  }, [router]);

  useEffect(() => {
    loadAdminData();
    setMounted(true);
  }, [loadAdminData]);

  // Handle Review (Approve/Reject)
  const handleReviewLog = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setActionLoading(id);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch(`/api/timelogs/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to review time log');
      }

      setSuccessMsg(`Log was successfully ${status.toLowerCase()}!`);
      // Reload logs silently
      await loadAdminData(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred during log review');
    } finally {
      setActionLoading(null);
    }
  };

  // Create New Project
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) {
      setErrorMsg('Project name is required');
      return;
    }

    setCreatingProject(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProjectName.trim(),
          description: newProjectDesc.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create project');
      }

      setSuccessMsg(`Project "${newProjectName}" created successfully!`);
      setNewProjectName('');
      setNewProjectDesc('');
      
      // Reload projects and other data silently
      await loadAdminData(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while creating project');
    } finally {
      setCreatingProject(false);
    }
  };

  // Handle Delete Log (Admin can delete any log)
  const handleDeleteLog = async (id: string) => {
    if (!confirm('Are you sure you want to delete this time log?')) return;
    setDeleteLogLoading(id);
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
      await loadAdminData(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete time log');
    } finally {
      setDeleteLogLoading(null);
    }
  };

  // CSV Export Handler
  const handleExportCSV = () => {
    const approvedLogs = timeLogs.filter((log) => log.status === 'APPROVED');
    if (approvedLogs.length === 0) {
      alert('No approved time logs to export.');
      return;
    }

    // Define CSV Headers
    const headers = [
      'Log ID',
      'Employee Name',
      'Employee Email',
      'Project/Restaurant',
      'Description',
      'Start Time',
      'End Time',
      'Duration (Minutes)',
      'Duration (Hours)',
      'Status',
      'Date Tracked'
    ];

    // Map time logs to CSV rows
    const rows = approvedLogs.map((log) => [
      log.id,
      log.user?.name || 'N/A',
      log.user?.email || 'N/A',
      log.project?.name || 'N/A',
      `"${(log.description || '').replace(/"/g, '""')}"`,
      new Date(log.startTime).toISOString(),
      new Date(log.endTime).toISOString(),
      log.durationInMinutes,
      (log.durationInMinutes / 60).toFixed(2),
      log.status,
      new Date(log.startTime).toLocaleDateString()
    ]);

    // Prepend UTF-8 BOM (\ufeff) to make Excel display Arabic characters correctly
    const csvContent = '\ufeff' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    
    // Create Blob and trigger download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `company_timelogs_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Logout Handler
  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        router.push('/login');
      }
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  // --- STATS CALCULATIONS (Current calendar month) ---
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const thisMonthLogs = timeLogs.filter((log) => {
    const d = new Date(log.startTime);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });

  const approvedLogsThisMonth = thisMonthLogs.filter((log) => log.status === 'APPROVED');

  // 1. Total Tracked Hours (This Month)
  const totalMinutesThisMonth = approvedLogsThisMonth.reduce((acc, log) => acc + log.durationInMinutes, 0);
  const totalHoursThisMonth = Math.round((totalMinutesThisMonth / 60) * 10) / 10;

  // 2. Pending Approvals Queue Count
  const pendingApprovalsCount = timeLogs.filter((log) => log.status === 'PENDING').length;

  // 3. Active Working Employees (who logged hours this month)
  const activeEmployeeIds = new Set(approvedLogsThisMonth.map((log) => log.userId));
  const activeEmployeesCount = activeEmployeeIds.size;

  // 4. Average Utilization Rate
  // Actual hours logged this month / Target hours per month for all active employees
  const targetHoursSum = employees
    .filter((emp) => emp.role === 'EMPLOYEE')
    .reduce((acc, emp) => acc + emp.targetHoursPerMonth, 0);

  const averageUtilizationRate = targetHoursSum > 0 
    ? Math.min(100, Math.round((totalHoursThisMonth / targetHoursSum) * 100))
    : 0;

  // --- CHARTS DATA PREPARATION ---
  // Group Approved hours per employee
  const employeeHoursMap: Record<string, number> = {};
  employees.forEach((emp) => {
    if (emp.role === 'EMPLOYEE') {
      employeeHoursMap[emp.name] = 0;
    }
  });

  timeLogs.forEach((log) => {
    if (log.status === 'APPROVED') {
      const name = log.user?.name;
      if (name && employeeHoursMap[name] !== undefined) {
        employeeHoursMap[name] += log.durationInMinutes;
      }
    }
  });

  const barChartData = Object.keys(employeeHoursMap).map((name) => ({
    name: name.split(' ')[0], // Use first name for space efficiency
    Hours: Math.round((employeeHoursMap[name] / 60) * 10) / 10,
  })).sort((a, b) => b.Hours - a.Hours);

  // Group Approved hours per Project
  const projectHoursMap: Record<string, number> = {};
  projects.forEach((proj) => {
    projectHoursMap[proj.name] = 0;
  });

  timeLogs.forEach((log) => {
    if (log.status === 'APPROVED') {
      const projName = log.project?.name;
      if (projName) {
        projectHoursMap[projName] = (projectHoursMap[projName] || 0) + log.durationInMinutes;
      }
    }
  });

  const pieChartData = Object.keys(projectHoursMap)
    .map((name) => ({
      name,
      value: Math.round((projectHoursMap[name] / 60) * 10) / 10,
    }))
    .filter((p) => p.value > 0);

  // --- PERFORMANCE LIST DATA ---
  const employeePerformanceList = employees
    .filter((emp) => emp.role === 'EMPLOYEE')
    .map((emp) => {
      // Calculate approved hours for this employee
      const empMinutes = timeLogs
        .filter((log) => log.userId === emp.id && log.status === 'APPROVED')
        .reduce((acc, log) => acc + log.durationInMinutes, 0);
      const empHours = Math.round((empMinutes / 60) * 10) / 10;
      
      const pct = emp.targetHoursPerMonth > 0 
        ? Math.round((empHours / emp.targetHoursPerMonth) * 100)
        : 0;

      return {
        ...emp,
        actualHours: empHours,
        percentage: Math.min(100, pct),
      };
    });

  // Filter list by search term
  const filteredPerformanceList = employeePerformanceList.filter(
    (emp) =>
      emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Filter PENDING approvals
  const pendingLogs = timeLogs.filter((log) => log.status === 'PENDING');

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          <p className="text-sm text-slate-400">Loading manager dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100 font-sans pb-16">
      
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-slate-950/60 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <Clock className="h-5 w-5 text-white" />
            </div>
            <span className="font-semibold text-lg tracking-wider bg-gradient-to-r from-white to-indigo-300 bg-clip-text text-transparent">
              TimeFlow Admin
            </span>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => loadAdminData(true)}
              disabled={refetching}
              className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-850 rounded-lg text-slate-400 hover:text-indigo-400 transition-all"
              title="Refresh Data"
            >
              <RefreshCw className={`h-4 w-4 ${refetching ? 'animate-spin text-indigo-400' : ''}`} />
            </button>
            
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-sm font-medium text-slate-200">{adminUser?.name}</span>
              <span className="text-xs text-slate-400">Manager / Admin</span>
            </div>
            
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 bg-slate-850 hover:bg-red-950/40 hover:text-red-400 transition-all px-3.5 py-1.5 rounded-lg border border-slate-700 hover:border-red-900 text-sm font-medium"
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

        {/* METRIC CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          
          {/* Card 1: Tracked Hours */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl flex items-center gap-4">
            <div className="bg-indigo-650/20 p-3.5 rounded-xl border border-indigo-500/20">
              <Clock className="h-6 w-6 text-indigo-400" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tracked Hours (Month)</p>
              <h3 className="text-2xl font-bold font-mono text-slate-100">{totalHoursThisMonth}h</h3>
            </div>
          </div>

          {/* Card 2: Pending Approvals */}
          <div className={`bg-slate-900 border p-6 rounded-2xl shadow-xl flex items-center gap-4 transition-all ${pendingApprovalsCount > 0 ? 'border-amber-900/60 bg-amber-950/5' : 'border-slate-800'}`}>
            <div className={`p-3.5 rounded-xl border ${pendingApprovalsCount > 0 ? 'bg-amber-650/20 border-amber-500/20' : 'bg-slate-800 border-slate-700'}`}>
              <AlertCircle className={`h-6 w-6 ${pendingApprovalsCount > 0 ? 'text-amber-400 animate-pulse' : 'text-slate-400'}`} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pending Approvals</p>
              <h3 className="text-2xl font-bold font-mono text-slate-100">{pendingApprovalsCount}</h3>
            </div>
          </div>

          {/* Card 3: Active Working Staff */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl flex items-center gap-4">
            <div className="bg-emerald-650/20 p-3.5 rounded-xl border border-emerald-500/20">
              <Users className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Employees</p>
              <h3 className="text-2xl font-bold font-mono text-slate-100">{activeEmployeesCount} <span className="text-xs text-slate-500 font-normal">logged</span></h3>
            </div>
          </div>

          {/* Card 4: Average Utilization */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl flex items-center gap-4">
            <div className="bg-purple-650/20 p-3.5 rounded-xl border border-purple-500/20">
              <TrendingUp className="h-6 w-6 text-purple-400" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Avg Utilization</p>
              <h3 className="text-2xl font-bold font-mono text-slate-100">{averageUtilizationRate}%</h3>
            </div>
          </div>

        </div>

        {/* DASHBOARD MIDDLE GRID (Charts and Approval Queue) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">

          {/* Approval Queue (Span 2) */}
          <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800/80 rounded-2xl shadow-xl p-6 backdrop-blur-sm flex flex-col min-h-[400px]">
            <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-400" />
              Manual Time Log Approval Queue
            </h2>

            {pendingLogs.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 py-12">
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mb-2" />
                <p className="text-sm font-medium text-slate-400">Approval queue is empty!</p>
                <p className="text-xs text-slate-600">All manual employee logs have been reviewed.</p>
              </div>
            ) : (
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-xs font-semibold">
                      <th className="pb-3 pr-4">Employee</th>
                      <th className="pb-3 pr-4">Project</th>
                      <th className="pb-3 pr-4">Activity</th>
                      <th className="pb-3 pr-4">Date / Time</th>
                      <th className="pb-3 pr-4 text-center">Duration</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {pendingLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/20">
                        {/* Employee name */}
                        <td className="py-4 pr-4">
                          <div className="font-semibold text-slate-200">{log.user?.name}</div>
                          <div className="text-xs text-slate-500">{log.user?.email}</div>
                        </td>

                        {/* Project */}
                        <td className="py-4 pr-4 text-slate-300 font-medium">
                          <span className="flex items-center gap-1.5">
                            <Building className="h-3.5 w-3.5 text-slate-500" />
                            {log.project?.name}
                          </span>
                        </td>

                        {/* Activity (Click to Expand) */}
                        <td 
                          className="py-4 pr-4 text-slate-300 cursor-pointer hover:text-slate-100 max-w-[180px] break-words select-none"
                          onClick={() => toggleExpandLog(log.id)}
                          title="Click to expand/collapse description"
                        >
                          {expandedLogIds[log.id] ? (
                            <div className="whitespace-pre-wrap text-xs bg-slate-950/90 p-2.5 rounded-xl border border-slate-800/60 leading-relaxed max-w-[280px]">
                              {log.description}
                            </div>
                          ) : (
                            <div className="truncate text-sm">{log.description}</div>
                          )}
                        </td>

                        {/* Date & Time */}
                        <td className="py-4 pr-4 text-slate-400 text-xs">
                          <div className="font-medium text-slate-350">{new Date(log.startTime).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div>
                          <div className="text-slate-500">
                            {new Date(log.startTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} - {new Date(log.endTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </td>

                        {/* Duration */}
                        <td className="py-4 pr-4 text-center font-mono text-slate-300">
                          {log.durationInMinutes >= 60
                            ? `${Math.floor(log.durationInMinutes / 60)}h ${log.durationInMinutes % 60}m`
                            : `${log.durationInMinutes}m`}
                        </td>

                        {/* Action buttons */}
                        <td className="py-4 text-right">
                          <div className="flex justify-end gap-2">
                            {actionLoading === log.id ? (
                              <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
                            ) : (
                              <>
                                <button
                                  onClick={() => handleReviewLog(log.id, 'APPROVED')}
                                  className="p-1.5 bg-emerald-950/60 border border-emerald-900/60 hover:bg-emerald-900/40 text-emerald-400 rounded-lg transition-all"
                                  title="Approve"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleReviewLog(log.id, 'REJECTED')}
                                  className="p-1.5 bg-rose-950/60 border border-rose-900/60 hover:bg-rose-900/40 text-rose-400 rounded-lg transition-all"
                                  title="Reject"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pie Chart Component */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col min-h-[400px]">
            <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
              <Building className="h-5 w-5 text-indigo-400" />
              Project Hour Distribution
            </h2>
            
            {pieChartData.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                <p className="text-sm">No project metrics to chart.</p>
                <p className="text-xs text-slate-600">Hours must be approved to render stats.</p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-between">
                <div className="h-[200px] w-full">
                  {mounted && (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value) => [`${value} hrs`, 'Tracked Time']}
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>

                {/* Pie Chart Legend */}
                <div className="mt-4 space-y-2 max-h-[120px] overflow-y-auto pr-1">
                  {pieChartData.map((entry, index) => (
                    <div key={entry.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-slate-350">
                        <span 
                          className="h-2.5 w-2.5 rounded-full shrink-0" 
                          style={{ backgroundColor: COLORS[index % COLORS.length] }} 
                        />
                        {entry.name}
                      </span>
                      <span className="font-semibold font-mono text-slate-200">{entry.value}h</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>

        {/* BOTTOM SECTION (Bar Chart and Employee Performance List) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Column 1: Bar Chart & Create Project (Span 1) */}
          <div className="flex flex-col gap-8 lg:col-span-1">
            
            {/* Bar Chart */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col h-[380px]">
              <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-indigo-400" />
                Hours Logged per Employee
              </h2>

              {barChartData.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                  <p className="text-sm">No employee hours to chart.</p>
                  <p className="text-xs text-slate-600">Hours must be approved to display metrics.</p>
                </div>
              ) : (
                <div className="flex-1 w-full h-[220px]">
                  {mounted && (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barChartData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                        <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                        <Tooltip
                          formatter={(value) => [`${value} hrs`, 'Work Hours']}
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px' }}
                        />
                        <Bar dataKey="Hours" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </div>

            {/* Create Project Form */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Building className="h-5 w-5 text-indigo-400" />
                Create New Project / Restaurant
              </h2>
              
              <form onSubmit={handleCreateProject} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Project / Restaurant Name
                  </label>
                  <input
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="e.g. Downtown Kitchen, North Branch"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={newProjectDesc}
                    onChange={(e) => setNewProjectDesc(e.target.value)}
                    placeholder="e.g. Main kitchen and dining areas"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingProject}
                  className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold py-2.5 px-4 rounded-xl transition-all shadow-md hover:shadow-indigo-500/10 cursor-pointer"
                >
                  {creatingProject ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <>
                      <Plus className="h-4.5 w-4.5" />
                      Add Project
                    </>
                  )}
                </button>
              </form>
            </div>

          </div>

          {/* Employee Performance List (Span 2) */}
          <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800/80 rounded-2xl shadow-xl p-6 backdrop-blur-sm flex flex-col min-h-[480px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-400" />
                Staff Performance & Utilization
              </h2>
              
              <div className="flex items-center gap-3">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search staff..."
                    className="bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-655 focus:outline-none focus:border-indigo-500 w-[180px]"
                  />
                </div>

                {/* CSV Export Button */}
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-3 py-1.5 rounded-lg text-xs transition-all shadow-md hover:shadow-indigo-550/10"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            {filteredPerformanceList.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                <p className="text-sm">No employees match your search.</p>
              </div>
            ) : (
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-xs font-semibold">
                      <th className="pb-3 pr-4">Staff Member</th>
                      <th className="pb-3 pr-4">Monthly Logged</th>
                      <th className="pb-3 pr-4">Target Hours</th>
                      <th className="pb-3 pr-4">Utilization Rate</th>
                      <th className="pb-3 text-right">Export</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {filteredPerformanceList.map((emp) => (
                      <tr key={emp.id} className="hover:bg-slate-800/20">
                        {/* Member */}
                        <td className="py-4 pr-4">
                          <div className="font-semibold text-slate-200">{emp.name}</div>
                          <div className="text-xs text-slate-500">{emp.email}</div>
                        </td>

                        {/* Monthly Logged */}
                        <td className="py-4 pr-4 font-mono font-semibold text-indigo-400">
                          {emp.actualHours}h
                        </td>

                        {/* Target Hours */}
                        <td className="py-4 pr-4 font-mono text-slate-450">
                          {emp.targetHoursPerMonth}h
                        </td>

                        {/* Utilization rate bar */}
                        <td className="py-4 pr-4">
                          <div className="w-[160px] sm:w-[200px]">
                            <div className="flex justify-between items-center text-xs mb-1.5">
                              <span className="text-slate-400">Monthly Goal</span>
                              <span className="font-bold text-slate-200">{emp.percentage}%</span>
                            </div>
                            <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-850">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  emp.percentage >= 100
                                    ? 'bg-emerald-500'
                                    : emp.percentage >= 70
                                    ? 'bg-indigo-500'
                                    : emp.percentage >= 35
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                                }`}
                                style={{ width: `${emp.percentage}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Actions / Individual Export & View History */}
                        <td className="py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => setViewLogsEmployee(emp)}
                              className="text-indigo-400 hover:text-indigo-350 font-medium text-xs bg-slate-900 border border-slate-800 hover:border-slate-700 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer"
                              title="View Log History"
                            >
                              History
                            </button>
                            <button
                              onClick={() => {
                                const empLogs = timeLogs.filter((log) => log.userId === emp.id && log.status === 'APPROVED');
                                if (empLogs.length === 0) {
                                  alert('No approved time logs to export for this employee.');
                                  return;
                                }
                                
                                const headers = ['Log ID', 'Project', 'Description', 'Start Time', 'End Time', 'Duration (Min)', 'Hours', 'Date Tracked'];
                                const rows = empLogs.map((log) => [
                                  log.id,
                                  log.project?.name || 'N/A',
                                  `"${(log.description || '').replace(/"/g, '""')}"`,
                                  log.startTime,
                                  log.endTime,
                                  log.durationInMinutes,
                                  (log.durationInMinutes / 60).toFixed(2),
                                  new Date(log.startTime).toLocaleDateString()
                                ]);

                                // Prepend UTF-8 BOM (\ufeff) to make Excel display Arabic characters correctly
                                const csvContent = '\ufeff' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
                                const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                                const url = URL.createObjectURL(blob);
                                const link = document.createElement('a');
                                link.setAttribute('href', url);
                                link.setAttribute('download', `timelogs_${emp.name.replace(/\s+/g, '_')}_export.csv`);
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                              }}
                              className="text-slate-400 hover:text-slate-350 font-medium text-xs bg-slate-900 border border-slate-800 hover:border-slate-700 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer"
                              title="Export Employee Logs"
                            >
                              Export
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>

      </main>

      {/* VIEW HISTORY MODAL */}
      {viewLogsEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-2xl shadow-2xl p-6 relative max-h-[90vh] flex flex-col">
            <button
              onClick={() => setViewLogsEmployee(null)}
              className="absolute right-4 top-4 text-slate-500 hover:text-slate-200 transition-colors p-1 cursor-pointer"
              title="Close Modal"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-xl font-bold text-slate-100 mb-2">Time Log History</h3>
            <p className="text-sm text-slate-400 mb-6">
              Reviewing all logged hours for <span className="font-semibold text-indigo-400">{viewLogsEmployee.name}</span> ({viewLogsEmployee.email}).
            </p>

            <div className="overflow-y-auto flex-1 pr-1">
              {timeLogs.filter(log => log.userId === viewLogsEmployee.id).length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <Clock className="h-10 w-10 text-slate-700 mx-auto mb-2" />
                  <p className="text-sm">No time logs recorded for this employee.</p>
                </div>
              ) : (
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-xs font-semibold">
                      <th className="pb-3 pr-4">Project</th>
                      <th className="pb-3 pr-4">Description</th>
                      <th className="pb-3 pr-4">Date & Time</th>
                      <th className="pb-3 pr-4 text-center">Duration</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {timeLogs
                      .filter(log => log.userId === viewLogsEmployee.id)
                      .map((log) => (
                        <tr key={log.id} className="hover:bg-slate-800/10">
                          {/* Project */}
                          <td className="py-3 pr-4 font-semibold text-slate-200">{log.project?.name}</td>
                          
                          {/* Description (Click to Expand) */}
                          <td 
                            className="py-3 pr-4 text-slate-355 cursor-pointer hover:text-slate-100 max-w-[200px] break-words select-none"
                            onClick={() => toggleExpandLog(log.id)}
                            title="Click to expand/collapse description"
                          >
                            {expandedLogIds[log.id] ? (
                              <div className="whitespace-pre-wrap text-xs bg-slate-950/90 p-2.5 rounded-xl border border-slate-800/60 leading-relaxed max-w-[280px]">
                                {log.description}
                              </div>
                            ) : (
                              <div className="truncate text-sm">{log.description}</div>
                            )}
                          </td>
                          
                          {/* Time */}
                          <td className="py-3 pr-4 text-slate-400 text-xs">
                            <div>{new Date(log.startTime).toLocaleDateString()}</div>
                            <div className="text-slate-500">
                              {new Date(log.startTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} - {new Date(log.endTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </td>
                          
                          {/* Duration */}
                          <td className="py-3 pr-4 text-center font-mono">
                            {log.durationInMinutes >= 60
                              ? `${Math.floor(log.durationInMinutes / 60)}h ${log.durationInMinutes % 60}m`
                              : `${log.durationInMinutes}m`}
                          </td>
                          
                          {/* Status */}
                          <td className="py-3 pr-4">
                            {log.status === 'APPROVED' && (
                              <span className="text-xs font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-900/60 px-2 py-0.5 rounded-full">
                                Approved
                              </span>
                            )}
                            {log.status === 'PENDING' && (
                              <span className="text-xs font-semibold text-amber-400 bg-amber-950/60 border border-amber-900/60 px-2 py-0.5 rounded-full">
                                Pending
                              </span>
                            )}
                            {log.status === 'REJECTED' && (
                              <span className="text-xs font-semibold text-rose-400 bg-rose-950/60 border border-rose-900/60 px-2 py-0.5 rounded-full">
                                Rejected
                              </span>
                            )}
                          </td>
                          
                          {/* Delete Action */}
                          <td className="py-3 text-right">
                            {deleteLogLoading === log.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-rose-500 inline text-right" />
                            ) : (
                              <button
                                onClick={() => handleDeleteLog(log.id)}
                                className="text-slate-500 hover:text-rose-400 p-1 hover:bg-slate-800 rounded transition-all cursor-pointer"
                                title="Delete Log"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
