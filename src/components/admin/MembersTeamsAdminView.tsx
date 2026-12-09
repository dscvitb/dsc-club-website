import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  fetchSupabaseTeams,
  saveSupabaseTeam,
  deleteSupabaseTeam,
  fetchSupabaseMembers,
  saveSupabaseMember,
  deleteSupabaseMember,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { ClubMemberRecord, ClubTeam, MemberPosition, RoleType } from "@/types/models";
import { sanitizeExportRows } from "@/lib/shared/sanitize";
import {
  Users,
  UserPlus,
  Trash2,
  Edit3,
  Layers,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Search,
  Lock,
  Plus,
  Download,
} from "lucide-react";

interface MembersTeamsAdminViewProps {
  userRole: RoleType;
  leadDomain: string;
  teamId?: string | null;
  defaultTenure?: string;
}

const ALL_POSITIONS: MemberPosition[] = [
  "Faculty Coordinator",
  "Panel",
  "Lead",
  "Co-Lead",
  "Core Member",
  "Member",
];

const TEAM_LEAD_ALLOWED_POSITIONS: MemberPosition[] = ["Co-Lead", "Core Member", "Member"];

export const MembersTeamsAdminView: React.FC<MembersTeamsAdminViewProps> = ({
  userRole,
  leadDomain,
  teamId,
  defaultTenure = "2026-27",
}) => {
  const isSuperAdmin = userRole === "super_admin";
  const isFaculty = userRole === "faculty_coordinator";
  const isTeamLead = userRole === "team_lead";
  const supabaseEnabled = isSupabaseConfigured();

  const [teams, setTeams] = useState<ClubTeam[]>([]);
  const [members, setMembers] = useState<ClubMemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [activeSubTab, setActiveSubTab] = useState<"members" | "teams">("members");
  const [filterTeamId, setFilterTeamId] = useState<string>("all");
  const [filterTenure, setFilterTenure] = useState<string>(defaultTenure);
  const [searchQuery, setSearchQuery] = useState("");

  // Member Form State
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRegNo, setMemberRegNo] = useState("");
  const [memberTeamId, setMemberTeamId] = useState("");
  const [memberPosition, setMemberPosition] = useState<MemberPosition>("Core Member");
  const [memberTitle, setMemberTitle] = useState("Core Member");
  const [memberTenure, setMemberTenure] = useState<string>(
    defaultTenure === "all" ? "2026-27" : defaultTenure
  );

  // Team Form State (Super Admin only)
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [teamCode, setTeamCode] = useState("");
  const [teamDesc, setTeamDesc] = useState("");
  const [teamOrder, setTeamOrder] = useState("10");
  const [teamRecruitable, setTeamRecruitable] = useState(true);
  const [teamActive, setTeamActive] = useState(true);

  const loadData = useCallback(async () => {
    if (!supabaseEnabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const [teamList, memberList] = await Promise.all([
        fetchSupabaseTeams(),
        fetchSupabaseMembers({
          ...(isTeamLead && teamId ? { teamId } : {}),
          includeAvatars: false,
        }),
      ]);
      setTeams(teamList);
      setMembers(memberList);

      if (isTeamLead && teamId) {
        setMemberTeamId(teamId);
        setFilterTeamId(teamId);
      } else if (teamList[0] && !memberTeamId) {
        setMemberTeamId(teamList[0].id);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load teams and members.");
    } finally {
      setLoading(false);
    }
  }, [supabaseEnabled, isTeamLead, teamId, memberTeamId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (isTeamLead && teamId && m.teamId !== teamId) return false;
      if (filterTenure !== "all" && (m.tenure || "2026-27") !== filterTenure) return false;
      if (filterTeamId !== "all" && m.teamId !== filterTeamId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.title.toLowerCase().includes(q) ||
          m.position.toLowerCase().includes(q) ||
          m.teamName.toLowerCase().includes(q) ||
          (m.email && m.email.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [members, isTeamLead, teamId, filterTeamId, searchQuery]);

  const resetMemberForm = () => {
    setEditingMemberId(null);
    setMemberName("");
    setMemberEmail("");
    setMemberRegNo("");
    setMemberPosition("Core Member");
    setMemberTitle("Core Member");
    if (isTeamLead && teamId) {
      setMemberTeamId(teamId);
    } else if (teams[0]) {
      setMemberTeamId(teams[0].id);
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFaculty) return;
    setErrorMsg("");
    setSuccessMsg("");

    const targetTeamId = isTeamLead && teamId ? teamId : memberTeamId;
    if (!memberName.trim() || !targetTeamId) {
      setErrorMsg("Member name and team are required.");
      return;
    }

    setSubmitting(true);
    try {
      const saved = await saveSupabaseMember({
        id: editingMemberId || undefined,
        fullName: memberName,
        email: memberEmail || undefined,
        regNumber: memberRegNo || undefined,
        teamId: targetTeamId,
        position: memberPosition,
        title: memberTitle.trim() || memberPosition,
        tenure: memberTenure,
      });
      setSuccessMsg(
        `${editingMemberId ? "Updated" : "Added"} ${saved.fullName} (${saved.title}) in ${saved.teamName}.`
      );
      resetMemberForm();
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save member.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditMember = (m: ClubMemberRecord) => {
    setEditingMemberId(m.id);
    setMemberName(m.fullName);
    setMemberEmail(m.email || "");
    setMemberRegNo(m.regNumber || "");
    setMemberTeamId(m.teamId);
    setMemberPosition(m.position);
    setMemberTitle(m.title);
    setMemberTenure(m.tenure || "2026-27");
    setActiveSubTab("members");
  };

  const handleDeleteMember = async (m: ClubMemberRecord) => {
    if (isFaculty) return;
    if (!confirm(`Remove ${m.fullName} from ${m.teamName}?`)) return;
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await deleteSupabaseMember(m.id);
      setSuccessMsg(`Removed ${m.fullName} from ${m.teamName}.`);
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete member.");
    }
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setErrorMsg("");
    setSuccessMsg("");
    if (!teamName.trim()) {
      setErrorMsg("Team name is required.");
      return;
    }
    setSubmitting(true);
    try {
      const saved = await saveSupabaseTeam({
        id: editingTeamId || undefined,
        name: teamName,
        shortCode: teamCode,
        description: teamDesc,
        skills: [],
        isRecruitable: teamRecruitable,
        isActive: teamActive,
        displayOrder: Number(teamOrder) || 10,
        questions: [],
      });
      setSuccessMsg(`${editingTeamId ? "Updated" : "Created"} team "${saved.name}".`);
      setEditingTeamId(null);
      setTeamName("");
      setTeamCode("");
      setTeamDesc("");
      setTeamOrder("10");
      setTeamRecruitable(true);
      setTeamActive(true);
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save team.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTeam = async (t: ClubTeam) => {
    if (!isSuperAdmin) return;
    if (!confirm(`Delete team "${t.name}"? Teams with existing members cannot be deleted.`)) return;
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await deleteSupabaseTeam(t.id);
      setSuccessMsg(`Deleted team "${t.name}".`);
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete team.");
    }
  };

  const handleExportExcel = async () => {
    const XLSX = await import("xlsx");
    const memberRows = sanitizeExportRows(
      filteredMembers.map((m, idx) => ({
        "S.No": idx + 1,
        "Full Name": m.fullName,
        "Reg Number": m.regNumber || "",
        Email: m.email || "",
        Team: m.teamName,
        Tenure: m.tenure || "2026-27",
        Position: m.position,
        Title: m.title,
        Active: m.isActive ? "Yes" : "No",
        "LinkedIn URL": m.linkedinUrl || "",
        "GitHub URL": m.githubUrl || "",
        "Joined At": m.joinedAt ? new Date(m.joinedAt).toLocaleDateString("en-IN") : "",
      }))
    );

    const teamRows = sanitizeExportRows(
      teams.map((t, idx) => ({
        "S.No": idx + 1,
        "Team Name": t.name,
        "Short Code": t.shortCode || "",
        Slug: t.slug,
        "Member Count": members.filter((m) => m.teamId === t.id).length,
        Recruitable: t.isRecruitable ? "Yes" : "No",
        Active: t.isActive ? "Yes" : "No",
        Description: t.description || "",
      }))
    );

    const wb = XLSX.utils.book_new();
    const wsMembers = XLSX.utils.json_to_sheet(memberRows);
    wsMembers["!cols"] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 15 },
      { wch: 32 },
      { wch: 22 },
      { wch: 18 },
      { wch: 20 },
      { wch: 8 },
      { wch: 28 },
      { wch: 28 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(wb, wsMembers, "Members");

    const wsTeams = XLSX.utils.json_to_sheet(teamRows);
    wsTeams["!cols"] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 12 },
      { wch: 22 },
      { wch: 14 },
      { wch: 12 },
      { wch: 8 },
      { wch: 40 },
    ];
    XLSX.utils.book_append_sheet(wb, wsTeams, "Teams");

    const dateTag = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `DSC_Teams_Members_${dateTag}.xlsx`);
  };

  if (!supabaseEnabled) {
    return (
      <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
        Supabase environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are not configured yet.
      </div>
    );
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header / RBAC Scope Banner */}
      <div className="p-5 rounded-2xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="size-4 text-cyan-400" />
            <span>Club Roster &amp; Teams Database</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            {isSuperAdmin
              ? "Super Admin (Panel): Full control over all teams, positions (Faculty Coordinator, Panel, Lead, Co-Lead, Core Member), and public roster."
              : isTeamLead
              ? `Team Lead Scope (${leadDomain}): You can view and manage Co-Leads, Core Members, and Members only within your own team.`
              : "Faculty Oversight: Read-only access to all club teams and member rosters."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab("members")}
            className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold cursor-pointer transition-colors ${
              activeSubTab === "members"
                ? "bg-cyan-500 text-slate-950"
                : "bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            Members ({filteredMembers.length})
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setActiveSubTab("teams")}
              className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold cursor-pointer transition-colors ${
                activeSubTab === "teams"
                  ? "bg-cyan-500 text-slate-950"
                  : "bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              Teams ({teams.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={loading || (filteredMembers.length === 0 && teams.length === 0)}
            className="px-3 py-1.5 rounded-xl font-mono text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30 transition-colors cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
            title="Export latest Teams & Members to Excel (.xlsx)"
          >
            <Download className="size-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {activeSubTab === "members" && (
        <>
          {/* Add / Edit Member Form */}
          {!isFaculty && (
            <form
              onSubmit={handleSaveMember}
              className="p-6 rounded-2xl bg-slate-900/80 border border-white/10 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
                  <UserPlus className="size-4" />
                  <span>{editingMemberId ? "Edit Club Member" : "Add New Club Member"}</span>
                </h4>
                {editingMemberId && (
                  <button
                    type="button"
                    onClick={resetMemberForm}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    required
                    className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Team *</label>
                  <select
                    value={isTeamLead && teamId ? teamId : memberTeamId}
                    onChange={(e) => setMemberTeamId(e.target.value)}
                    disabled={isTeamLead}
                    className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none disabled:opacity-60"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Position *</label>
                  <select
                    value={memberPosition}
                    onChange={(e) => {
                      const pos = e.target.value as MemberPosition;
                      setMemberPosition(pos);
                      setMemberTitle(pos);
                    }}
                    className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                  >
                    {(isTeamLead ? TEAM_LEAD_ALLOWED_POSITIONS : ALL_POSITIONS).map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Display Title * (e.g. President, Lead, Core Member)
                  </label>
                  <input
                    type="text"
                    value={memberTitle}
                    onChange={(e) => setMemberTitle(e.target.value)}
                    placeholder="e.g. President / Co-Lead"
                    required
                    className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Member Email (For self-profile login)</label>
                  <input
                    type="email"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="member@vitbhopal.ac.in"
                    className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Reg Number (Optional)</label>
                  <input
                    type="text"
                    value={memberRegNo}
                    onChange={(e) => setMemberRegNo(e.target.value)}
                    placeholder="23BCE10001"
                    className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                {isSuperAdmin && (
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Tenure *</label>
                    <select
                      value={memberTenure}
                      onChange={(e) => setMemberTenure(e.target.value)}
                      className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                    >
                      <option value="2026-27">2026-27 (Current)</option>
                      <option value="2025-26">2025-26 (Alumni)</option>
                      <option value="2024-25">2024-25 (Alumni)</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <RefreshCw className="size-3.5 animate-spin" />}
                  <span>{editingMemberId ? "Save Changes" : "+ Add Member to Roster"}</span>
                </button>
              </div>
            </form>
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search member name, title, or team..."
                className="w-full bg-slate-950 border border-white/15 text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isTeamLead && (
                <select
                  value={filterTenure}
                  onChange={(e) => setFilterTenure(e.target.value)}
                  className="bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                >
                  <option value="all">All Tenures ({members.length})</option>
                  <option value="2026-27">2026-27 (Current)</option>
                  <option value="2025-26">2025-26 (Alumni)</option>
                  <option value="2024-25">2024-25 (Alumni)</option>
                </select>
              )}

              {!isTeamLead && (
                <select
                  value={filterTeamId}
                  onChange={(e) => setFilterTeamId(e.target.value)}
                  className="bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                >
                  <option value="all">All Teams</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Members List */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-slate-400 font-mono text-xs flex items-center justify-center gap-2">
                <RefreshCw className="size-4 animate-spin text-cyan-400" />
                <span>Loading club roster from Supabase...</span>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-8 text-center text-slate-400 font-mono text-xs">
                No members match the current filter.
              </div>
            ) : (
              <div className="divide-y divide-white/5 text-xs">
                {filteredMembers.map((m) => {
                  const canEditThis =
                    isSuperAdmin ||
                    (isTeamLead &&
                      m.teamId === teamId &&
                      TEAM_LEAD_ALLOWED_POSITIONS.includes(m.position));

                  return (
                    <div
                      key={m.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/5 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{m.fullName}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                            {m.title}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-slate-300">
                            {m.teamName}
                          </span>
                        </div>
                        {(m.email || m.regNumber) && (
                          <div className="text-[11px] font-mono text-slate-400 mt-1">
                            {[m.regNumber, m.email].filter(Boolean).join(" • ")}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {canEditThis ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEditMember(m)}
                              className="p-2 rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 cursor-pointer"
                              title="Edit Member"
                            >
                              <Edit3 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMember(m)}
                              className="p-2 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                              title="Remove Member"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500">
                            <Lock className="size-3" /> Read-only
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {activeSubTab === "teams" && isSuperAdmin && (
        <div className="space-y-6">
          {/* Add / Edit Team Form */}
          <form
            onSubmit={handleSaveTeam}
            className="p-6 rounded-2xl bg-slate-900/80 border border-white/10 space-y-4"
          >
            <h4 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
              <Layers className="size-4" />
              <span>{editingTeamId ? "Edit Club Team" : "Create New Club Team"}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="text-[11px] text-slate-400 block mb-1">Team Name *</label>
                <input
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. AI & Research Team"
                  required
                  className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Short Code</label>
                <input
                  type="text"
                  value={teamCode}
                  onChange={(e) => setTeamCode(e.target.value)}
                  placeholder="e.g. AIR"
                  className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Display Order</label>
                <input
                  type="number"
                  value={teamOrder}
                  onChange={(e) => setTeamOrder(e.target.value)}
                  className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="text-[11px] text-slate-400 block mb-1">Description</label>
                <input
                  type="text"
                  value={teamDesc}
                  onChange={(e) => setTeamDesc(e.target.value)}
                  placeholder="What does this team build or manage?"
                  className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-5 text-xs text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teamRecruitable}
                    onChange={(e) => setTeamRecruitable(e.target.checked)}
                    className="rounded border-white/20"
                  />
                  <span>Open in Hiring Portal</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teamActive}
                    onChange={(e) => setTeamActive(e.target.checked)}
                    className="rounded border-white/20"
                  />
                  <span>Active on Website</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <Plus className="size-3.5" />
                <span>{editingTeamId ? "Update Team" : "Save Team"}</span>
              </button>
            </div>
          </form>

          {/* Teams List */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 divide-y divide-white/5 text-xs">
            {teams.map((t) => (
              <div
                key={t.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-500">#{t.displayOrder}</span>
                    <span className="font-bold text-white">{t.name}</span>
                    {t.shortCode && (
                      <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] text-slate-300">
                        {t.shortCode}
                      </span>
                    )}
                    {t.isRecruitable && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono text-[10px]">
                        Hiring Enabled
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">{t.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTeamId(t.id);
                      setTeamName(t.name);
                      setTeamCode(t.shortCode || "");
                      setTeamDesc(t.description);
                      setTeamOrder(String(t.displayOrder));
                      setTeamRecruitable(t.isRecruitable);
                      setTeamActive(t.isActive);
                    }}
                    className="p-2 rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 cursor-pointer"
                    title="Edit Team"
                  >
                    <Edit3 className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTeam(t)}
                    className="p-2 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                    title="Delete Team"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
