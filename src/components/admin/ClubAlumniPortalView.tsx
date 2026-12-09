import React, { useState, useEffect, useMemo } from "react";
import { fetchSupabaseMembers, isSupabaseConfigured } from "@/lib/supabase";
import type { ClubMemberRecord } from "@/types/models";
import { MemberProfileView } from "./MemberProfileView";
import { sanitizeExternalUrl } from "@/lib/shared/sanitize";
import { Award, Users, User, Search, RefreshCw, Linkedin, Github } from "lucide-react";

interface ClubAlumniPortalViewProps {
  userEmail: string;
  initialProfile: ClubMemberRecord;
  onSignOut: () => void;
}

export const ClubAlumniPortalView: React.FC<ClubAlumniPortalViewProps> = ({
  userEmail,
  initialProfile,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<"profile" | "current_tenure">("profile");
  const [currentMembers, setCurrentMembers] = useState<ClubMemberRecord[]>([]);
  const [loadingRoster, setLoadingRoster] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedTeam, setSelectedTeam] = useState<string>("All");

  const isAlumni = (initialProfile.tenure || "2026-27") !== "2026-27";

  useEffect(() => {
    if (activeTab !== "current_tenure" || currentMembers.length > 0 || !isSupabaseConfigured()) {
      return;
    }
    setLoadingRoster(true);
    fetchSupabaseMembers({ activeOnly: true, tenure: "2026-27", includeAvatars: false })
      .then((list) => setCurrentMembers(list))
      .catch(() => setCurrentMembers([]))
      .finally(() => setLoadingRoster(false));
  }, [activeTab, currentMembers.length]);

  const teams = useMemo(() => {
    const set = new Set<string>();
    for (const m of currentMembers) {
      if (m.teamName) set.add(m.teamName);
    }
    return ["All", ...Array.from(set)];
  }, [currentMembers]);

  const filteredCurrent = useMemo(() => {
    return currentMembers.filter((m) => {
      if (selectedTeam !== "All" && m.teamName !== selectedTeam) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.title.toLowerCase().includes(q) ||
          m.teamName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [currentMembers, selectedTeam, searchQuery]);

  return (
    <div className="admin-page-container max-w-5xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/10 pb-6 mb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-mono mb-2">
            <Award className="size-3.5" />
            <span>
              {isAlumni
                ? `DSC CLUB ALUMNI (${initialProfile.tenure})`
                : `DSC CLUB MEMBER (${initialProfile.tenure || "2026-27"})`}
            </span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white">
            {isAlumni ? "Club Alumni Portal" : "DSC Member Portal"}
          </h1>
          <span className="text-xs text-slate-400 font-mono">
            Signed in as: <strong className="text-slate-200">{userEmail}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="px-4 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold hover:bg-rose-500/30 transition-colors cursor-pointer"
        >
          Sign Out
        </button>
      </div>

      {/* Portal Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-2 cursor-pointer border transition-colors ${
            activeTab === "profile"
              ? "bg-cyan-500 text-slate-950 border-cyan-500"
              : "bg-slate-900/70 text-slate-300 border-white/10 hover:border-white/25"
          }`}
        >
          <User className="size-3.5" />
          <span>My Profile &amp; Tenures</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("current_tenure")}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-2 cursor-pointer border transition-colors ${
            activeTab === "current_tenure"
              ? "bg-cyan-500 text-slate-950 border-cyan-500"
              : "bg-slate-900/70 text-slate-300 border-white/10 hover:border-white/25"
          }`}
        >
          <Users className="size-3.5" />
          <span>Current Tenure (2026-27)</span>
        </button>
      </div>

      {activeTab === "profile" ? (
        <MemberProfileView userEmail={userEmail} initialProfile={initialProfile} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search current 2026-27 members by name, team, or role..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900/80 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <select
              value={selectedTeam}
              onChange={(e) => setSelectedTeam(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900/80 border border-white/10 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {teams.map((t) => (
                <option key={t} value={t}>
                  {t === "All" ? "All Teams (2026-27)" : t}
                </option>
              ))}
            </select>
          </div>

          {loadingRoster ? (
            <div className="p-10 text-center text-xs font-mono text-slate-400 flex items-center justify-center gap-2">
              <RefreshCw className="size-4 animate-spin text-cyan-400" />
              <span>Loading 2026-27 tenure directory...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCurrent.map((m) => {
                const safeLinkedin = sanitizeExternalUrl(m.linkedinUrl);
                const safeGithub = sanitizeExternalUrl(m.githubUrl);
                return (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400">
                          {m.teamName}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-300">
                          {m.title}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{m.fullName}</h3>
                      {m.bio && (
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{m.bio}</p>
                      )}
                    </div>

                    {(safeLinkedin || safeGithub) && (
                      <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                        {safeLinkedin && (
                          <a
                            href={safeLinkedin}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-mono text-blue-300 hover:text-blue-200 flex items-center gap-1"
                          >
                            <Linkedin className="size-3" /> LinkedIn
                          </a>
                        )}
                        {safeGithub && (
                          <a
                            href={safeGithub}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-mono text-slate-300 hover:text-white flex items-center gap-1"
                          >
                            <Github className="size-3" /> GitHub
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
