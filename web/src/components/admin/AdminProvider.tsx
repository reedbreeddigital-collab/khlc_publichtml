"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Kanban,
  Trophy,
  Inbox,
  Building2,
  GraduationCap,
  ExternalLink,
  Menu,
  X,
  Database,
  RefreshCw,
  ArrowUpRight,
  CalendarClock,
  FileQuestion,
  Users,
  Lock,
  LogOut,
  ShieldCheck,
  Cpu,
  Eye,
  EyeOff,
} from "lucide-react";
import KhlcLogo from "@/components/KhlcLogo";
import {
  initialCrmLeads,
  type CrmLead,
  type LeadActivity,
} from "@/data/crm";
import {
  apiRequest,
  getApiBase,
  type QuizWithStats,
  type Question,
  type Student,
  type AdminAttemptView,
  type CompetitionLevel,
  type QuizStatus,
  type RegistrationAvailability,
  updateRegistrationAvailability,
} from "@/lib/quizApi";
import type {
  ProjectSubmission,
  JudgingScores,
} from "@/components/admin/ProjectSubmissionsModule";

export interface NewsletterSubscriber {
  email: string;
  subscribedAt: string;
}

export interface LiveEnquiry {
  id: string;
  pathway: string;
  fullName: string;
  phone: string;
  email: string;
  orgDetail: string;
  focus: string;
  message?: string;
  createdAt: string;
}

export interface LiveEvolveReg {
  id: string;
  referenceId: string;
  track: string;
  schoolName: string;
  schoolLocation: string;
  coordinatorName: string;
  phone: string;
  email: string;
  projectPath?: string;
  projectTheme?: string;
  createdAt: string;
}

interface AdminContextValue {
  apiConnected: boolean;
  dbStatus: string;
  syncing: boolean;
  leads: CrmLead[];
  liveEnquiries: LiveEnquiry[];
  liveEvolveRegs: LiveEvolveReg[];
  quizzes: QuizWithStats[];
  questions: Question[];
  students: Student[];
  attempts: AdminAttemptView[];
  projects: ProjectSubmission[];
  subscribers: NewsletterSubscriber[];
  syncWithBackend: () => Promise<void>;
  handleAddLead: (
    input: Omit<CrmLead, "id" | "createdAt" | "activities">
  ) => Promise<void>;
  handleUpdateLead: (id: string, patch: Partial<CrmLead>) => Promise<void>;
  handleAddActivity: (
    id: string,
    activity: Omit<LeadActivity, "id" | "timestamp">
  ) => Promise<void>;
  handleDeleteLead: (id: string) => Promise<void>;
  promoteEnquiryToCrm: (enq: LiveEnquiry) => void;
  handleCreateQuiz: (payload: {
    title: string;
    edition: string;
    level: CompetitionLevel;
    topics: string[];
    questionLimit: number;
    durationMinutes: number;
    startsAt: string;
    endsAt: string;
    maxScore: number;
    passMark: number;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    status: QuizStatus;
  }) => Promise<void>;
  handleUpdateQuiz: (
    id: string,
    patch: Record<string, unknown>
  ) => Promise<void>;
  handleDeleteQuiz: (id: string) => Promise<void>;
  handleCreateQuestion: (
    payload: Omit<Question, "id" | "createdAt">
  ) => Promise<void>;
  handleUpdateQuestion: (id: string, patch: Partial<Question>) => Promise<void>;
  handleDeleteQuestion: (id: string) => Promise<void>;
  handleImportCsv: (
    csvText: string,
    quizId?: string
  ) => Promise<{ imported: number; skipped: number }>;
  handleCreateStudent: (payload: {
    fullName: string;
    schoolName: string;
    schoolLocation: string;
    level: CompetitionLevel;
    className: string;
    examCode?: string;
    pinCode?: string;
  }) => Promise<void>;
  handleDeleteStudent: (id: string) => Promise<void>;
  handleImportRegistrations: () => Promise<{ imported: number }>;
  handleResetAttempt: (attemptId: string) => Promise<void>;
  handleReviewProject: (
    id: string,
    patch: {
      instructorFeedback: string;
      status: string;
      judgingScores: JudgingScores;
    }
  ) => Promise<void>;
  exportSubscribersCsv: () => void;
  registrationAvailability: RegistrationAvailability;
  handleUpdateRegistrationAvailability: (
    avail: RegistrationAvailability
  ) => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdmin must be used inside AdminProvider");
  }
  return ctx;
}

const STORAGE_KEY = "khlc_admin_crm_leads_v1";
const ADMIN_TOKEN_KEY = "khlc_admin_session_token_v1";

function normalizePath(p: string): string {
  return p.replace(/\/+$/, "") || "/admin";
}

const ROUTE_TITLES: Record<string, string> = {
  "/admin": "Admin Console Overview",
  "/admin/quizzes": "Evolve 8.0 Quiz & Schedule Manager",
  "/admin/questions": "Evolve 8.0 Question Bank",
  "/admin/students": "Student Roster, Login Slips & Live Attempts",
  "/admin/projects": "Evolve 8.0 Project Track Proposals & Judging",
  "/admin/crm": "School Partnerships & Growth CRM",
  "/admin/evolve": "Evolve 8.0 School Registrations",
  "/admin/enquiries": "Website Enquiry Inbox & Newsletter Subscribers",
};

export default function AdminProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = normalizePath(usePathname() || "/admin");
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Admin auth state
  const [adminToken, setAdminToken] = useState<string>("");
  const [authChecked, setAuthChecked] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Data state
  const [leads, setLeads] = useState<CrmLead[]>(initialCrmLeads);
  const [apiConnected, setApiConnected] = useState(false);
  const [dbStatus, setDbStatus] = useState<string>("checking");
  const [syncing, setSyncing] = useState(false);
  const [liveEnquiries, setLiveEnquiries] = useState<LiveEnquiry[]>([]);
  const [liveEvolveRegs, setLiveEvolveRegs] = useState<LiveEvolveReg[]>([]);
  const [quizzes, setQuizzes] = useState<QuizWithStats[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attempts, setAttempts] = useState<AdminAttemptView[]>([]);
  const [projects, setProjects] = useState<ProjectSubmission[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [registrationAvailability, setRegistrationAvailability] =
    useState<RegistrationAvailability>({
      open: true,
      message:
        "Registration for Evolve 8.0 is currently closed. For enquiries or late registration assistance, please contact Kingshouse Learning Centre.",
    });

  const apiBase = getApiBase();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLeads(parsed);
        }
      }
      const savedToken = window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
      if (savedToken) {
        setAdminToken(savedToken);
      }
    } catch {
      // ignore storage errors
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    } catch {
      // ignore storage errors
    }
  }, [leads]);

  const syncWithBackend = useCallback(
    async (tokenOverride?: string) => {
      if (!apiBase) return;
      const activeToken = tokenOverride ?? adminToken;
      setSyncing(true);
      try {
        const [healthRes, leadsRes, enqRes, evolveRes, regStatusRes] =
          await Promise.allSettled([
            fetch(`${apiBase}/api/v1/health`, { cache: "no-store" }),
            fetch(`${apiBase}/api/v1/crm/leads`, { cache: "no-store" }),
            fetch(`${apiBase}/api/v1/enquiries`, { cache: "no-store" }),
            fetch(`${apiBase}/api/v1/evolve/registrations`, {
              cache: "no-store",
            }),
            fetch(`${apiBase}/api/v1/evolve/registration-status`, {
              cache: "no-store",
            }),
          ]);

        if (healthRes.status === "fulfilled" && healthRes.value.ok) {
          const h = await healthRes.value.json();
          setDbStatus(h.database || "connected");
          setApiConnected(true);
        } else {
          setApiConnected(false);
        }

        if (leadsRes.status === "fulfilled" && leadsRes.value.ok) {
          const json = await leadsRes.value.json();
          if (Array.isArray(json.data) && json.data.length > 0) {
            setLeads(json.data);
          }
          setApiConnected(true);
        }

        if (enqRes.status === "fulfilled" && enqRes.value.ok) {
          const json = await enqRes.value.json();
          setLiveEnquiries(json.data || []);
        }

        if (evolveRes.status === "fulfilled" && evolveRes.value.ok) {
          const json = await evolveRes.value.json();
          setLiveEvolveRegs(json.data || []);
        }

        if (regStatusRes.status === "fulfilled" && regStatusRes.value.ok) {
          const json = await regStatusRes.value.json();
          if (json?.data) {
            setRegistrationAvailability(json.data);
          }
        }

        if (activeToken) {
          const results = await Promise.allSettled([
            apiRequest<{ data: QuizWithStats[] }>("/api/v1/admin/quizzes", {
              token: activeToken,
            }),
            apiRequest<{ data: Question[] }>("/api/v1/admin/questions", {
              token: activeToken,
            }),
            apiRequest<{ data: Student[] }>("/api/v1/admin/students", {
              token: activeToken,
            }),
            apiRequest<{ data: AdminAttemptView[] }>("/api/v1/admin/attempts", {
              token: activeToken,
            }),
            apiRequest<{ data: ProjectSubmission[] }>("/api/v1/admin/projects", {
              token: activeToken,
            }),
            apiRequest<{ data: NewsletterSubscriber[] }>(
              "/api/v1/admin/newsletter",
              { token: activeToken }
            ),
          ]);

          // Check if token expired on any protected endpoint
          const unauthorized = results.some(
            (r) =>
              r.status === "rejected" &&
              (r.reason as { status?: number })?.status === 401
          );
          if (unauthorized) {
            setAdminToken("");
            try {
              window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
            } catch {
              // ignore
            }
            return;
          }

          if (results[0].status === "fulfilled") {
            setQuizzes(results[0].value.data || []);
          }
          if (results[1].status === "fulfilled") {
            setQuestions(results[1].value.data || []);
          }
          if (results[2].status === "fulfilled") {
            setStudents(results[2].value.data || []);
          }
          if (results[3].status === "fulfilled") {
            setAttempts(results[3].value.data || []);
          }
          if (results[4].status === "fulfilled") {
            setProjects(results[4].value.data || []);
          }
          if (results[5].status === "fulfilled") {
            setSubscribers(results[5].value.data || []);
          }
        }
      } finally {
        setSyncing(false);
      }
    },
    [apiBase, adminToken]
  );

  // Auto-sync on mount, auth change, and sub-page navigation
  useEffect(() => {
    if (authChecked && apiBase) {
      void syncWithBackend();
    }
  }, [authChecked, apiBase, adminToken, pathname, syncWithBackend]);

  // Auto-sync whenever admin switches back to this browser tab (picks up live student quiz attempts immediately!)
  useEffect(() => {
    if (!authChecked || !apiBase || !adminToken) return;
    const onFocus = () => {
      void syncWithBackend();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [authChecked, apiBase, adminToken, syncWithBackend]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await apiRequest<{ token: string }>("/api/v1/admin/login", {
        method: "POST",
        body: { email: loginEmail, password: loginPassword },
      });
      setAdminToken(res.token);
      try {
        window.sessionStorage.setItem(ADMIN_TOKEN_KEY, res.token);
      } catch {
        // ignore
      }
      setLoginPassword("");
      await syncWithBackend(res.token);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : "Invalid admin credentials"
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminToken("");
    try {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {
      // ignore
    }
  };

  // CRM handlers
  const handleAddLead = async (
    input: Omit<CrmLead, "id" | "createdAt" | "activities">
  ) => {
    const newLead: CrmLead = {
      ...input,
      id: `lead_${Date.now().toString().slice(-5)}`,
      createdAt: new Date().toISOString().slice(0, 10),
      activities: [
        {
          id: `act_${Date.now()}`,
          type: "Note",
          summary: "Lead created in KHLC CRM.",
          author: "KHLC Admin",
          timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
        },
      ],
    };
    setLeads((prev) => [newLead, ...prev]);
    if (apiBase && apiConnected) {
      try {
        await fetch(`${apiBase}/api/v1/crm/leads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newLead),
        });
      } catch {
        // local updated
      }
    }
  };

  const handleUpdateLead = async (id: string, patch: Partial<CrmLead>) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
    );
    if (apiBase && apiConnected) {
      try {
        await fetch(`${apiBase}/api/v1/crm/leads/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
      } catch {
        // local updated
      }
    }
  };

  const handleAddActivity = async (
    id: string,
    activity: Omit<LeadActivity, "id" | "timestamp">
  ) => {
    const newAct: LeadActivity = {
      ...activity,
      id: `act_${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
    };
    setLeads((prev) =>
      prev.map((l) =>
        l.id === id ? { ...l, activities: [newAct, ...l.activities] } : l
      )
    );
    if (apiBase && apiConnected) {
      try {
        await fetch(`${apiBase}/api/v1/crm/leads/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newActivity: newAct }),
        });
      } catch {
        // local updated
      }
    }
  };

  const handleDeleteLead = async (id: string) => {
    setLeads((prev) => prev.filter((l) => l.id !== id));
    if (apiBase && apiConnected) {
      try {
        await fetch(`${apiBase}/api/v1/crm/leads/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
      } catch {
        // local updated
      }
    }
  };

  const promoteEnquiryToCrm = (enq: LiveEnquiry) => {
    void handleAddLead({
      organization: enq.orgDetail || enq.fullName,
      contactName: enq.fullName,
      contactRole: enq.pathway,
      segment:
        enq.pathway === "schools"
          ? "School Partnership"
          : enq.pathway === "partners"
          ? "Institutional / CSR"
          : enq.pathway === "instructors"
          ? "Instructor"
          : "Parent / Learner",
      stage: "new",
      priority: enq.pathway === "schools" ? "High" : "Medium",
      phone: enq.phone,
      email: enq.email,
      location: "Lagos",
      programInterest: enq.focus,
      estimatedValueNgn: enq.pathway === "schools" ? 1500000 : 150000,
      assignedTo: "BD Team",
      nextFollowUp: new Date(Date.now() + 2 * 86400000)
        .toISOString()
        .slice(0, 10),
      notes: enq.message || "Promoted from Website Enquiry Inbox.",
    });
    router.push("/admin/crm");
  };

  // Quiz Engine & Project Handlers
  const handleCreateQuiz: AdminContextValue["handleCreateQuiz"] = async (
    payload
  ) => {
    await apiRequest("/api/v1/admin/quizzes", {
      method: "POST",
      token: adminToken,
      body: payload,
    });
    await syncWithBackend();
  };

  const handleUpdateQuiz: AdminContextValue["handleUpdateQuiz"] = async (
    id,
    patch
  ) => {
    await apiRequest(`/api/v1/admin/quizzes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token: adminToken,
      body: patch,
    });
    await syncWithBackend();
  };

  const handleDeleteQuiz = async (id: string) => {
    await apiRequest(`/api/v1/admin/quizzes/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token: adminToken,
    });
    await syncWithBackend();
  };

  const handleCreateQuestion: AdminContextValue["handleCreateQuestion"] = async (
    payload
  ) => {
    await apiRequest("/api/v1/admin/questions", {
      method: "POST",
      token: adminToken,
      body: payload,
    });
    await syncWithBackend();
  };

  const handleUpdateQuestion: AdminContextValue["handleUpdateQuestion"] = async (
    id,
    patch
  ) => {
    await apiRequest(`/api/v1/admin/questions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token: adminToken,
      body: patch,
    });
    await syncWithBackend();
  };

  const handleDeleteQuestion = async (id: string) => {
    await apiRequest(`/api/v1/admin/questions/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token: adminToken,
    });
    await syncWithBackend();
  };

  const handleImportCsv = async (csvText: string, quizId?: string) => {
    const res = await apiRequest<{ imported: number; skipped: number }>(
      "/api/v1/admin/questions/import",
      {
        method: "POST",
        token: adminToken,
        body: { csv: csvText, quizId: quizId || "" },
      }
    );
    await syncWithBackend();
    return res;
  };

  const handleCreateStudent: AdminContextValue["handleCreateStudent"] = async (
    payload
  ) => {
    await apiRequest("/api/v1/admin/students", {
      method: "POST",
      token: adminToken,
      body: payload,
    });
    await syncWithBackend();
  };

  const handleDeleteStudent = async (id: string) => {
    await apiRequest(`/api/v1/admin/students/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token: adminToken,
    });
    await syncWithBackend();
  };

  const handleImportRegistrations = async () => {
    const res = await apiRequest<{ imported: number }>(
      "/api/v1/admin/students/import-registrations",
      {
        method: "POST",
        token: adminToken,
      }
    );
    await syncWithBackend();
    return res;
  };

  const handleResetAttempt = async (attemptId: string) => {
    await apiRequest(
      `/api/v1/admin/attempts/${encodeURIComponent(attemptId)}/reset`,
      {
        method: "POST",
        token: adminToken,
      }
    );
    await syncWithBackend();
  };

  const handleReviewProject: AdminContextValue["handleReviewProject"] = async (
    id,
    patch
  ) => {
    await apiRequest(`/api/v1/admin/projects/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token: adminToken,
      body: patch,
    });
    await syncWithBackend();
  };

  const exportSubscribersCsv = () => {
    const csv = [
      "email,subscribed_at",
      ...subscribers.map((s) => `${s.email},${s.subscribedAt}`),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "khlc-newsletter-subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUpdateRegistrationAvailability = async (
    avail: RegistrationAvailability
  ) => {
    if (!adminToken) throw new Error("Admin session expired");
    const updated = await updateRegistrationAvailability(avail, adminToken);
    setRegistrationAvailability(updated);
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#100038] px-4 py-12 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#9dff13] border-t-transparent" />
          <p className="text-xs font-bold uppercase tracking-wider text-white/70">
            Loading Admin Console...
          </p>
        </div>
      </div>
    );
  }

  // Protected Admin Login Screen
  if (!adminToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#100038] px-4 py-12 text-white">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white p-7 text-[#0d002b] shadow-2xl">
          <div className="flex items-center justify-between">
            <KhlcLogo className="h-9 w-auto" />
            <span className="inline-flex items-center gap-1 rounded-full bg-[#3b00b3]/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#3b00b3]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Protected Console
            </span>
          </div>

          <h1 className="mt-5 text-xl font-extrabold text-[#0d002b]">
            KHLC Admin Console Sign In
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            Sign in to manage Evolve 8.0 scheduled quizzes, question bank,
            student login slips, project judging, and CRM leads.
          </p>

          {loginError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#0d002b]">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter admin email"
                className="mt-1 w-full rounded-xl border border-gray-200 bg-[#faf9ff] px-3.5 py-2.5 text-sm text-[#0d002b] focus:border-[#3b00b3] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0d002b]">
                Admin Password / Passcode
              </label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-gray-200 bg-[#faf9ff] py-2.5 pl-3.5 pr-11 text-sm text-[#0d002b] focus:border-[#3b00b3] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-[#3b00b3] transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3b00b3] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#9dff13] hover:text-[#0d002b] transition-colors disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              <span>{loggingIn ? "Verifying..." : "Unlock Admin Console"}</span>
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4 text-xs text-gray-500">
            <Link href="/evolve" className="font-bold hover:text-[#3b00b3]">
              ← Evolve 8.0 Portal
            </Link>
            <Link
              href="/evolve/quiz"
              className="font-bold text-[#3b00b3] hover:underline"
            >
              Student Exam Login →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const quizNav = [
    {
      href: "/admin",
      label: "Overview",
      badge: "",
      icon: LayoutDashboard,
    },
    {
      href: "/admin/quizzes",
      label: "Quiz Manager",
      badge: String(quizzes.length),
      icon: CalendarClock,
    },
    {
      href: "/admin/questions",
      label: "Question Bank",
      badge: String(questions.length),
      icon: FileQuestion,
    },
    {
      href: "/admin/students",
      label: "Student Roster",
      badge: String(students.length),
      icon: Users,
    },
    {
      href: "/admin/projects",
      label: "Project Judging",
      badge: String(projects.length),
      icon: Cpu,
    },
  ];

  const opsNav = [
    {
      href: "/admin/crm",
      label: "CRM Pipeline",
      badge: String(leads.length),
      icon: Kanban,
    },
    {
      href: "/admin/evolve",
      label: "Evolve 8.0 Entries",
      badge: String(
        liveEvolveRegs.length ||
          leads.filter((l) => l.segment === "Evolve 8.0").length
      ),
      icon: Trophy,
    },
    {
      href: "/admin/enquiries",
      label: "Enquiries & News",
      badge: String(liveEnquiries.length + subscribers.length),
      icon: Inbox,
    },
  ];

  const upcomingModules = [
    { label: "Partner Schools", icon: Building2 },
    { label: "Instructors & Deployment", icon: GraduationCap },
  ];

  const currentTitle = ROUTE_TITLES[pathname] || "KHLC Admin Console";

  return (
    <AdminContext.Provider
      value={{
        apiConnected,
        dbStatus,
        syncing,
        leads,
        liveEnquiries,
        liveEvolveRegs,
        quizzes,
        questions,
        students,
        attempts,
        projects,
        subscribers,
        syncWithBackend: () => syncWithBackend(),
        handleAddLead,
        handleUpdateLead,
        handleAddActivity,
        handleDeleteLead,
        promoteEnquiryToCrm,
        handleCreateQuiz,
        handleUpdateQuiz,
        handleDeleteQuiz,
        handleCreateQuestion,
        handleUpdateQuestion,
        handleDeleteQuestion,
        handleImportCsv,
        handleCreateStudent,
        handleDeleteStudent,
        handleImportRegistrations,
        handleResetAttempt,
        handleReviewProject,
        exportSubscribersCsv,
        registrationAvailability,
        handleUpdateRegistrationAvailability,
      }}
    >
      <div className="flex min-h-screen bg-[#f4f3fa] text-[#0d002b]">
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-[#0d002b]/60 lg:hidden print:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Left Dark Brand Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col justify-between bg-[#100038] text-white transition-transform duration-200 lg:static lg:translate-x-0 print:hidden ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div>
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <Link href="/" className="flex items-center gap-2">
                <KhlcLogo className="h-9 w-auto" variant="dark" />
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden text-white/70 hover:text-white"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-5 pt-4">
              <span className="inline-block rounded-full bg-[#9dff13]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9dff13]">
                KHLC Admin Console
              </span>
            </div>

            <div className="mt-4 px-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/40">
                Evolve 8.0 Competition
              </p>
            </div>
            <nav className="mt-1.5 space-y-1 px-3">
              {quizNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold transition-all ${
                      active
                        ? "bg-[#3b00b3] text-white shadow-md"
                        : "text-white/75 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 ${
                          active ? "text-[#9dff13]" : "text-white/60"
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          active
                            ? "bg-[#9dff13] text-[#0d002b]"
                            : "bg-white/10 text-white/80"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-5 px-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/40">
                Operations &amp; Growth
              </p>
            </div>
            <nav className="mt-1.5 space-y-1 px-3">
              {opsNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold transition-all ${
                      active
                        ? "bg-[#3b00b3] text-white shadow-md"
                        : "text-white/75 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 ${
                          active ? "text-[#9dff13]" : "text-white/60"
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        active
                          ? "bg-[#9dff13] text-[#0d002b]"
                          : "bg-white/10 text-white/80"
                      }`}
                    >
                      {item.badge}
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-6 px-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/40">
                Next Modules
              </p>
              <div className="mt-2 space-y-1">
                {upcomingModules.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <div
                      key={mod.label}
                      className="flex items-center justify-between rounded-xl px-2 py-1.5 text-xs text-white/45"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        <span>{mod.label}</span>
                      </span>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] uppercase">
                        Soon
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 p-4 space-y-2.5">
            <div className="flex items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2 text-[11px]">
              <Database
                className={`h-3.5 w-3.5 ${
                  apiConnected ? "text-[#9dff13]" : "text-[#38e0ff]"
                }`}
              />
              <span className="text-white/80">
                {apiConnected
                  ? dbStatus === "connected"
                    ? "Neon Postgres Connected"
                    : "Go API Connected"
                  : "Local CRM Mode"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px] text-white/75 px-1">
              <Link
                href="/evolve/quiz"
                className="inline-flex items-center gap-1 hover:text-[#9dff13]"
              >
                <span>Quiz Portal</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
              <Link
                href="/evolve/results"
                className="inline-flex items-center gap-1 hover:text-[#9dff13]"
              >
                <span>Results Page</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 py-2 text-[11px] font-bold text-white/80 hover:border-red-400 hover:text-red-300 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col min-w-0">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-gray-200/80 bg-white/95 px-4 py-3.5 backdrop-blur-md sm:px-6 lg:px-8 print:hidden">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-[#0d002b]"
                aria-label="Open sidebar"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-base sm:text-lg font-extrabold text-[#0d002b]">
                  {currentTitle}
                </h1>
                <p className="text-[11px] text-gray-500">
                  Kingshouse Learning Centre · <code>{pathname}</code>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {apiBase && (
                <button
                  type="button"
                  onClick={() => syncWithBackend()}
                  disabled={syncing}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-[#0d002b] hover:border-[#3b00b3]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                  />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              )}
              <Link
                href="/evolve/results"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#faf6ff] border border-[#3b00b3]/20 px-3.5 py-2 text-xs font-extrabold text-[#3b00b3] hover:bg-[#3b00b3] hover:text-white transition-colors"
              >
                <span>Official Results</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}
