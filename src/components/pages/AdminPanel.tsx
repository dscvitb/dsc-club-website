import React, { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";
import { FirebaseConfigNotice } from "@/components/auth/FirebaseConfigNotice";
import { isSupabaseConfigured, fetchMyMemberProfileByEmail } from "@/lib/supabase";
import type { ClubMemberRecord, RoleType, LeadDomain } from "@/types/models";
import { MemberProfileView } from "@/components/admin/MemberProfileView";
import { AdminDashboardOverview } from "@/components/admin/AdminDashboardOverview";
import { RegistrationsAdminView } from "@/components/admin/RegistrationsAdminView";
import { HiringAdminView } from "@/components/hiring/HiringAdminView";
import { TeamLeadManager } from "@/components/admin/TeamLeadManager";
import { MembersTeamsAdminView } from "@/components/admin/MembersTeamsAdminView";
import { GalleryAdminView } from "@/components/admin/GalleryAdminView";
import { ActivityLogView } from "@/components/admin/ActivityLogView";
import { DatabaseBackupView } from "@/components/admin/DatabaseBackupView";
import { FinanceSectionView } from "@/components/finance/FinanceSectionView";
import { FacultyOversightView } from "@/components/faculty/FacultyOversightView";
import { EventsAdminView } from "@/components/events/EventsAdminView";
import {
  ShieldCheck,
  Crown,
  GraduationCap,
  Users,
  LayoutDashboard,
  Calendar,
  Ticket,
  Briefcase,
  History,
  Settings,
  LogOut,
  RefreshCw,
  Lock,
  Wallet,
  AlertCircle,
  Camera,
  User,
  ArrowLeft,
  Menu,
  X,
} from "lucide-react";
import "./AdminPanel.css";

export const AdminPanel: React.FC = () => {
  const {
    user,
    role,
    leadDomain,
    teamId,
    title,
    isConfigured,
    loading,
    error: authError,
    signInWithGoogle,
    signOut,
    refreshClaims,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [refreshingClaims, setRefreshingClaims] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string>("");
  const [memberProfile, setMemberProfile] = useState<ClubMemberRecord | null>(null);
  const [checkingProfile, setCheckingProfile] = useState<boolean>(false);

  useEffect(() => {
    if (!user?.email || !isSupabaseConfigured()) {
      setMemberProfile(null);
      return;
    }
    // Only fetch full member profile (including avatar) when needed for member view or My Profile tab
    if (role !== "member" && activeTab !== "profile") {
      return;
    }
    if (memberProfile) return;
    setCheckingProfile(true);
    fetchMyMemberProfileByEmail(user.email)
      .then((prof) => setMemberProfile(prof))
      .catch(() => setMemberProfile(null))
      .finally(() => setCheckingProfile(false));
  }, [user?.email, role, activeTab, memberProfile]);

  // 1. Unconfigured Environment State
  if (!isConfigured) {
    return <FirebaseConfigNotice />;
  }

  // 2. Loading Session State
  if (loading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center">
        <div className="flex items-center gap-3 text-cyan-400 font-mono text-xs">
          <RefreshCw className="size-4 animate-spin" />
          <span>Validating Administrator Credentials...</span>
        </div>
      </div>
    );
  }

  // Handle Google Sign-in action
  const handleGoogleSignIn = async () => {
    setLocalError("");
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const firebaseErr = err as { code?: string; message?: string };
      if (firebaseErr?.code !== "auth/popup-closed-by-user") {
        setLocalError(firebaseErr?.message || "Failed to sign in with Google.");
      }
    } finally {
      setSigningIn(false);
    }
  };

  // 3. Unauthenticated State (Prompt Google Sign-In)
  if (!user) {
    return (
      <div className="admin-page-container flex flex-col items-center justify-center px-4 py-16">
        <div className="w-full max-w-md p-8 rounded-3xl bg-slate-900/90 border border-white/10 shadow-2xl backdrop-blur-xl relative text-left">
          <div className="flex items-center justify-between mb-4">
            <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Lock className="size-6" />
            </div>
            <img src="/DSClogo.png" alt="DSC VIT Bhopal" className="h-10 w-auto object-contain" />
          </div>

          <h2 className="text-2xl font-display font-bold text-white mb-1">
            DSC Club Management Panel
          </h2>
          <p className="text-xs text-slate-400 mb-6">
            Restricted to Executive Board, Faculty Coordinator, and Domain Leads.
          </p>

          {(localError || authError) && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0 text-rose-400" />
              <span>{localError || authError}</span>
            </div>
          )}

          <div className="space-y-4 text-xs">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2.5 disabled:opacity-50"
            >
              {signingIn ? (
                <>
                  <RefreshCw className="size-4 animate-spin text-slate-950" />
                  <span>Connecting with Google...</span>
                </>
              ) : (
                <>
                  <svg className="size-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Sign In with University Google Account</span>
                </>
              )}
            </button>

            <div className="pt-4 border-t border-white/10 text-[11px] text-slate-400 leading-relaxed">
              <span className="text-cyan-400 font-mono font-semibold block mb-1">
                🔒 Cryptographic RBAC Verification
              </span>
              Access requires pre-authorized custom claims issued by the Club Executive Board. General club members are denied access to management routes.
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authenticated Member State (Show Member Profile if registered in club_members; otherwise Access Denied)
  if (role === "member") {
    if (checkingProfile) {
      return (
        <div className="flex min-h-[400px] items-center justify-center">
          <div className="flex items-center gap-3 text-cyan-400 font-mono text-xs">
            <RefreshCw className="size-4 animate-spin" />
            <span>Loading Member Profile...</span>
          </div>
        </div>
      );
    }

    if (memberProfile) {
      return (
        <div className="admin-page-container max-w-4xl mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/10 pb-6 mb-8">
            <div>
              <h1 className="text-2xl font-display font-bold text-white">
                DSC Member Profile
              </h1>
              <span className="text-xs text-slate-400 font-mono">
                Signed in as: <strong className="text-slate-200">{user.email}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="px-4 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold hover:bg-rose-500/30 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
          <MemberProfileView userEmail={user.email || ""} initialProfile={memberProfile} />
        </div>
      );
    }

    return (
      <div className="admin-page-container flex flex-col items-center justify-center px-4 py-16">
        <div className="w-full max-w-md p-8 rounded-3xl bg-slate-900/90 border border-rose-500/30 shadow-2xl backdrop-blur-xl relative text-left">
          <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 mb-4">
            <Lock className="size-6" />
          </div>

          <h2 className="text-2xl font-display font-bold text-white mb-2">
            Access Denied
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed mb-4">
            Signed in as <strong className="text-white">{user.email}</strong>.
          </p>
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs mb-6 leading-relaxed">
            This university account does not possess assigned management panel privileges. If a Super Admin just granted your role, refresh your permissions or sign out and sign back in to activate your updated token.
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={refreshingClaims}
              onClick={async () => {
                setRefreshingClaims(true);
                try {
                  await refreshClaims();
                } finally {
                  setRefreshingClaims(false);
                }
              }}
              className="w-full py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/30 text-cyan-300 font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 ${refreshingClaims ? "animate-spin" : ""}`} />
              <span>{refreshingClaims ? "Refreshing Token..." : "Refresh Permissions"}</span>
            </button>

            <button
              type="button"
              onClick={signOut}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Sign Out &amp; Try Another Account</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5. Authorized Panel Member
  const isSuperAdmin = role === "super_admin";
  const isFaculty = role === "faculty_coordinator";
  const isTeamLead = role === "team_lead";
  const isPhotographyLead =
    isTeamLead && String(leadDomain).toLowerCase().includes("photography");
  const currentUserEmail = user.email || "";

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    visible: boolean;
    variant?: "default" | "faculty";
  }> = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="size-4" />, visible: true },
    { id: "events", label: "Event Management", icon: <Calendar className="size-4" />, visible: true },
    {
      id: "faculty_oversight",
      label: "Faculty Oversight",
      icon: <GraduationCap className="size-4" />,
      visible: isFaculty,
      variant: "faculty",
    },
    {
      id: "registrations",
      label: "Registrations",
      icon: <Ticket className="size-4" />,
      visible: isSuperAdmin || isFaculty,
    },
    {
      id: "recruitment",
      label: isTeamLead ? `Recruitment (${leadDomain})` : "Recruitment",
      icon: <Briefcase className="size-4" />,
      visible: true,
    },
    {
      id: "finance",
      label: "Finance & Accounts",
      icon: <Wallet className="size-4" />,
      visible: isSuperAdmin || isFaculty,
    },
    {
      id: "members",
      label: isTeamLead ? `My Team (${leadDomain})` : "Teams & Members",
      icon: <Users className="size-4" />,
      visible: true,
    },
    {
      id: "gallery",
      label: "Event Photos",
      icon: <Camera className="size-4" />,
      visible: isSuperAdmin || isFaculty || isPhotographyLead,
    },
    {
      id: "profile",
      label: "My Profile",
      icon: <User className="size-4" />,
      visible: true,
    },
    {
      id: "team_leads",
      label: "Team Leads (RBAC)",
      icon: <ShieldCheck className="size-4" />,
      visible: isSuperAdmin,
    },
    {
      id: "logs",
      label: "Audit Trail",
      icon: <History className="size-4" />,
      visible: isSuperAdmin || isFaculty,
    },
    {
      id: "settings",
      label: "Settings & Backup",
      icon: <Settings className="size-4" />,
      visible: isSuperAdmin,
    },
  ];

  const visibleNavItems = navItems.filter((item) => item.visible);
  const activeItemLabel = visibleNavItems.find((i) => i.id === activeTab)?.label || "Dashboard";

  const sidebarItemClass = (id: string, variant: "default" | "faculty" = "default") => {
    const base =
      "w-full px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold flex items-center gap-3 transition-all cursor-pointer text-left";
    if (variant === "faculty") {
      return `${base} ${
        activeTab === id
          ? "bg-purple-600 text-white shadow-sm"
          : "text-slate-600 hover:bg-purple-50 hover:text-purple-700"
      }`;
    }
    return `${base} ${
      activeTab === id
        ? "bg-[#0052cc] text-white shadow-sm"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;
  };

  return (
    <div className="admin-page-container flex min-h-screen !p-0">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        aria-label="Management panel navigation"
        className={`fixed inset-y-0 left-0 z-50 w-68 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5 overflow-y-auto flex-1">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2 pb-5 mb-5 border-b border-slate-200">
            <Link to="/" className="flex items-center gap-2.5">
              <img src="/DSClogo.png" alt="DSC VIT Bhopal" className="h-9 w-auto object-contain" />
              <div>
                <div className="font-mono text-xs font-black tracking-tight text-slate-900">
                  DSC VIT BHOPAL
                </div>
                <div className="font-mono text-[10px] text-[#0052cc] font-bold uppercase">
                  Management Panel
                </div>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Vertical Nav Links */}
          <nav className="space-y-1">
            {visibleNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                aria-current={activeTab === item.id ? "page" : undefined}
                className={sidebarItemClass(item.id, item.variant)}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-200 space-y-2 bg-slate-50/70">
          <Link
            to="/"
            className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-900 text-xs font-mono font-bold flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Website</span>
          </Link>

          <button
            type="button"
            onClick={signOut}
            className="w-full px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-mono font-bold hover:bg-rose-100 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="size-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                    isSuperAdmin
                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                      : isFaculty
                      ? "bg-purple-50 text-purple-700 border border-purple-200"
                      : "bg-blue-50 text-[#0052cc] border border-blue-200"
                  }`}
                >
                  {isSuperAdmin && <Crown className="size-3" />}
                  {isFaculty && <GraduationCap className="size-3" />}
                  {isTeamLead && <Users className="size-3" />}
                  <span>{title}</span>
                </span>

                {isTeamLead && (
                  <span className="px-2 py-0.5 rounded-full font-mono text-[10px] bg-slate-100 text-slate-600">
                    Scope: {leadDomain}
                  </span>
                )}
              </div>
              <h1 className="text-lg sm:text-xl font-display font-bold text-slate-900 truncate mt-0.5">
                {activeItemLabel}
              </h1>
            </div>
          </div>

          <div className="hidden sm:block text-right">
            <span className="text-[11px] text-slate-500 font-mono block">Signed in as</span>
            <strong className="text-xs text-slate-900 font-mono">{currentUserEmail}</strong>
          </div>
        </header>

        {/* Active Panel Content */}
        <div className="p-4 sm:p-8 max-w-6xl w-full mx-auto animate-fadeIn">
        {activeTab === "dashboard" && (
          <AdminDashboardOverview
            userRole={role}
            leadDomain={leadDomain}
            onNavigateTab={(t) => setActiveTab(t)}
          />
        )}

        {activeTab === "events" && (
          <EventsAdminView
            userRole={role}
            leadDomain={leadDomain}
            actorEmail={currentUserEmail}
            actorUid={user?.uid || "admin-uid"}
            actorName={user?.displayName || title}
          />
        )}

        {activeTab === "faculty_oversight" && isFaculty && (
          <FacultyOversightView
            actorEmail={currentUserEmail}
            onNavigateTab={(t) => setActiveTab(t)}
          />
        )}

        {activeTab === "registrations" && (isSuperAdmin || isFaculty) && (
          <RegistrationsAdminView
            userRole={role}
            actorEmail={currentUserEmail}
          />
        )}

        {activeTab === "recruitment" && (
          <HiringAdminView
            userRole={role}
            leadDomain={leadDomain}
            actorEmail={currentUserEmail}
          />
        )}

        {activeTab === "finance" && (isSuperAdmin || isFaculty) && (
          <FinanceSectionView
            userRole={role}
            actorEmail={currentUserEmail}
          />
        )}

        {activeTab === "members" && (
          <MembersTeamsAdminView
            userRole={role}
            leadDomain={leadDomain}
            teamId={teamId}
          />
        )}

        {activeTab === "gallery" && (isSuperAdmin || isFaculty || isPhotographyLead) && (
          <GalleryAdminView userRole={role} leadDomain={leadDomain} />
        )}

        {activeTab === "profile" && (
          <MemberProfileView userEmail={currentUserEmail} initialProfile={memberProfile} />
        )}

        {activeTab === "team_leads" && isSuperAdmin && (
          <TeamLeadManager actorEmail={currentUserEmail} />
        )}

        {activeTab === "logs" && (isSuperAdmin || isFaculty) && (
          <ActivityLogView />
        )}

        {activeTab === "settings" && isSuperAdmin && (
          <DatabaseBackupView actorEmail={currentUserEmail} />
        )}
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
