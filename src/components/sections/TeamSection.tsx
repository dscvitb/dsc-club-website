import React, { useState, useMemo, useEffect, useRef } from "react";
import { Search, Users, ArrowRight, RefreshCw, Linkedin, Github, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ModalPortal } from "@/components/ui/modal-portal";
import { useDialogBehavior } from "@/hooks/useDialogBehavior";
import { sanitizeExternalUrl } from "@/lib/shared/sanitize";
import {
  isSupabaseConfigured,
  fetchSupabaseMembers,
  fetchSupabaseMemberAvatars,
  fetchSupabaseTeams,
} from "@/lib/supabase";

export interface TeamMember {
  id?: string | undefined;
  teamId?: string | undefined;
  tenure?: string | undefined;
  name: string;
  role: string;
  avatarUrl?: string | undefined;
  bio?: string | undefined;
  linkedinUrl?: string | undefined;
  githubUrl?: string | undefined;
  regNumber?: string | undefined;
  group:
    | "Panel"
    | "HR Team"
    | "Event Management Team"
    | "PR & Outreach Team"
    | "Content Team"
    | "Technical Team"
    | "Social Media Team"
    | "Design Team"
    | "Photography Team"
    | "Software Dev Team";
}

const teamMembers: TeamMember[] = [
  // PANEL
  { name: "Divish Jain", role: "President", group: "Panel" },
  { name: "Kritika Maurya", role: "Vice President", group: "Panel" },
  { name: "Aman Panday", role: "General Secretary", group: "Panel" },
  { name: "Somya Tiwari", role: "Joint Secretary", group: "Panel" },
  { name: "Shriyash Sahu", role: "Ops Manager", group: "Panel" },

  // HR TEAM
  { name: "Aditya Saini", role: "Lead", group: "HR Team" },
  { name: "Vedant Patil", role: "Co-Lead", group: "HR Team" },
  { name: "Gargi Singh", role: "Core Member", group: "HR Team" },
  { name: "Swagatika Priyadarshini Sahoo", role: "Core Member", group: "HR Team" },
  { name: "Tanisha Sethi", role: "Core Member", group: "HR Team" },
  { name: "Mitali Pandey", role: "Core Member", group: "HR Team" },
  { name: "Aryan Awasthi", role: "Core Member", group: "HR Team" },
  { name: "Aryan Raj Mishra", role: "Core Member", group: "HR Team" },

  // EVENT MANAGEMENT TEAM
  { name: "Ayush Gupta", role: "Lead", group: "Event Management Team" },
  { name: "Arunika Bag", role: "Co-Lead", group: "Event Management Team" },
  { name: "Ashutosh Shrivastava", role: "Co-Lead", group: "Event Management Team" },
  { name: "Divyansh Dhimole", role: "Core Member", group: "Event Management Team" },
  { name: "Akshat Mujmer", role: "Core Member", group: "Event Management Team" },
  { name: "Anshima", role: "Core Member", group: "Event Management Team" },
  { name: "Nilesh Ugale", role: "Core Member", group: "Event Management Team" },
  { name: "Ayush Ranjan", role: "Core Member", group: "Event Management Team" },
  { name: "Prashant Dubey", role: "Core Member", group: "Event Management Team" },
  { name: "Rakshit Yadav", role: "Core Member", group: "Event Management Team" },
  { name: "Anushka Dubey", role: "Core Member", group: "Event Management Team" },
  { name: "Bhawesh Kumar Gautam", role: "Core Member", group: "Event Management Team" },
  { name: "Sandeep Ganesh", role: "Core Member", group: "Event Management Team" },
  { name: "Anvesha Agrawal", role: "Core Member", group: "Event Management Team" },
  { name: "Satwik Singh", role: "Core Member", group: "Event Management Team" },
  { name: "Anushka Sahu", role: "Core Member", group: "Event Management Team" },
  { name: "Khushi Thakur", role: "Core Member", group: "Event Management Team" },
  { name: "Krishna Nishad", role: "Core Member", group: "Event Management Team" },
  { name: "Tejal Sharma", role: "Core Member", group: "Event Management Team" },
  { name: "Abhinav Gomra", role: "Core Member", group: "Event Management Team" },
  { name: "Siddhi Gupta", role: "Core Member", group: "Event Management Team" },
  { name: "Salam Khan", role: "Core Member", group: "Event Management Team" },

  // PR AND OUTREACH TEAM
  { name: "Shalini Pal", role: "Lead", group: "PR & Outreach Team" },
  { name: "Soumya Chouhan", role: "Co-Lead", group: "PR & Outreach Team" },
  { name: "Sousthab Mitra", role: "Core Member", group: "PR & Outreach Team" },
  { name: "Pranjal Bhatnagar", role: "Core Member", group: "PR & Outreach Team" },
  { name: "Anandita Sharma", role: "Core Member", group: "PR & Outreach Team" },
  { name: "Karan Kumar Gupta", role: "Core Member", group: "PR & Outreach Team" },
  { name: "Sivi Shrivastav", role: "Core Member", group: "PR & Outreach Team" },
  { name: "Vijval Singh", role: "Core Member", group: "PR & Outreach Team" },

  // CONTENT TEAM
  { name: "Jihi Mamtani", role: "Lead", group: "Content Team" },
  { name: "Anusha Singh Rajput", role: "Co-Lead", group: "Content Team" },
  { name: "Shruti Mishra", role: "Core Member", group: "Content Team" },
  { name: "Akshat Singh", role: "Core Member", group: "Content Team" },
  { name: "Ananya Pandey", role: "Core Member", group: "Content Team" },
  { name: "Bhavesh Wadhwani", role: "Core Member", group: "Content Team" },
  { name: "Ashi Gupta", role: "Core Member", group: "Content Team" },

  // TECHNICAL TEAM
  { name: "Sumit Tripathi", role: "Lead", group: "Technical Team" },
  { name: "Abhishek Bochare", role: "Core Member", group: "Technical Team" },
  { name: "Sparsh Kapoor", role: "Core Member", group: "Technical Team" },
  { name: "Harshit Mohta", role: "Core Member", group: "Technical Team" },
  { name: "Divyanshi Adhikari", role: "Core Member", group: "Technical Team" },
  { name: "Monika Sahu", role: "Core Member", group: "Technical Team" },
  { name: "Parth Chopra", role: "Core Member", group: "Technical Team" },
  { name: "Anwesha Dhote", role: "Core Member", group: "Technical Team" },
  { name: "Mansi Kumari", role: "Core Member", group: "Technical Team" },
  { name: "Siddhi Dogne", role: "Core Member", group: "Technical Team" },
  { name: "Kuldeep", role: "Core Member", group: "Technical Team" },

  // SOCIAL MEDIA TEAM
  { name: "Himesh Jham", role: "Lead", group: "Social Media Team" },
  { name: "Shalvi Pandey", role: "Co-Lead", group: "Social Media Team" },
  { name: "Pari Pancholiya", role: "Co-Lead", group: "Social Media Team" },
  { name: "Ankit Kumar Yadav", role: "Core Member", group: "Social Media Team" },
  { name: "Rudra Pratap Singh", role: "Core Member", group: "Social Media Team" },
  { name: "Sanidhya Raj", role: "Core Member", group: "Social Media Team" },
  { name: "Aarushi Raizada", role: "Core Member", group: "Social Media Team" },
  { name: "Utkarsh Agrawal", role: "Core Member", group: "Social Media Team" },
  { name: "Shrashti Bansal", role: "Core Member", group: "Social Media Team" },
  { name: "Indrayudh Paul", role: "Core Member", group: "Social Media Team" },
  { name: "Riddhima Gupta", role: "Core Member", group: "Social Media Team" },
  { name: "Aastha Sharma", role: "Core Member", group: "Social Media Team" },
  { name: "Dhanraj Choudhary", role: "Core Member", group: "Social Media Team" },
  { name: "Muskan Bhatia", role: "Core Member", group: "Social Media Team" },
  { name: "Abhinav Sharma", role: "Core Member", group: "Social Media Team" },
  { name: "Sohini Dutta", role: "Core Member", group: "Social Media Team" },
  { name: "Aashish", role: "Core Member", group: "Social Media Team" },
  { name: "N Nishchay Reddy", role: "Core Member", group: "Social Media Team" },

  // DESIGN TEAM
  { name: "Pranjal Tiwari", role: "Lead", group: "Design Team" },
  { name: "Aditya Pandey", role: "Co-Lead", group: "Design Team" },
  { name: "Ishani Sahay", role: "Co-Lead", group: "Design Team" },
  { name: "Saumya Dayal", role: "Core Member", group: "Design Team" },
  { name: "Vaibhav Santosh Tiwari", role: "Core Member", group: "Design Team" },
  { name: "Abhishek", role: "Core Member", group: "Design Team" },
  { name: "Drishti Singh", role: "Core Member", group: "Design Team" },
  { name: "Prisha Sharma", role: "Core Member", group: "Design Team" },

  // PHOTOGRAPHY TEAM
  { name: "Prabhav Sharma", role: "Lead", group: "Photography Team" },
  { name: "Neha A", role: "Core Member", group: "Photography Team" },
  { name: "Vaishnavi Gupta", role: "Core Member", group: "Photography Team" },
  { name: "Prince Gupta", role: "Core Member", group: "Photography Team" },
  { name: "Parimal Vinod Swami", role: "Core Member", group: "Photography Team" },

  // SOFTWARE DEV TEAM
  { name: "Neel Pandey", role: "Lead", group: "Software Dev Team" },
  { name: "Aarush Rahul Patel", role: "Co-Lead", group: "Software Dev Team" },
  { name: "Sanskar", role: "Co-Lead", group: "Software Dev Team" },
  { name: "Nikhil Kumar Tiwari", role: "Core Member", group: "Software Dev Team" },
  { name: "Shresth Bhargava", role: "Core Member", group: "Software Dev Team" },
  { name: "Tanishka", role: "Core Member", group: "Software Dev Team" },
  { name: "Ritik", role: "Core Member", group: "Software Dev Team" },
  { name: "Varun Saini", role: "Core Member", group: "Software Dev Team" },
  { name: "Rajnarayan", role: "Core Member", group: "Software Dev Team" },
  { name: "Anish", role: "Core Member", group: "Software Dev Team" },
  { name: "Ananya", role: "Core Member", group: "Software Dev Team" },
];

const departmentTabs = [
  "Panel",
  "Software Dev Team",
  "Technical Team",
  "Event Management Team",
  "Design Team",
  "Content Team",
  "PR & Outreach Team",
  "HR Team",
  "Social Media Team",
  "Photography Team",
  "All Members",
] as const;

export const TeamSection: React.FC = () => {
  const supabaseEnabled = isSupabaseConfigured();
  const [liveMembers, setLiveMembers] = useState<TeamMember[]>(
    supabaseEnabled ? [] : teamMembers
  );
  const [liveTabs, setLiveTabs] = useState<string[]>(
    supabaseEnabled ? ["Panel", "All Members"] : [...departmentTabs]
  );
  const [teamIdByName, setTeamIdByName] = useState<Record<string, string>>({});
  const [avatarMap, setAvatarMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(supabaseEnabled);
  const [activeTenure, setActiveTenure] = useState<string>("2026-27");
  const [activeGroup, setActiveGroup] = useState<string>("Panel");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const loadedAvatarTeamsRef = useRef<Set<string>>(new Set());
  const spotlightRef = useRef<HTMLDivElement>(null);
  useDialogBehavior(Boolean(selectedMember), spotlightRef, {
    onClose: () => setSelectedMember(null),
  });

  useEffect(() => {
    if (!supabaseEnabled) return;
    let mounted = true;
    (async () => {
      try {
        const [teamsData, membersData] = await Promise.all([
          fetchSupabaseTeams({ activeOnly: true }),
          fetchSupabaseMembers({ activeOnly: true, includeAvatars: false }),
        ]);
        if (!mounted) return;
        const mapped: TeamMember[] = membersData.map((m) => ({
          id: m.id,
          teamId: m.teamId,
          tenure: m.tenure || "2026-27",
          name: m.fullName,
          role: m.title || m.position,
          ...(m.avatarUrl ? { avatarUrl: m.avatarUrl } : {}),
          ...(m.bio ? { bio: m.bio } : {}),
          ...(m.linkedinUrl ? { linkedinUrl: m.linkedinUrl } : {}),
          ...(m.githubUrl ? { githubUrl: m.githubUrl } : {}),
          ...(m.regNumber ? { regNumber: m.regNumber } : {}),
          group: m.teamName as TeamMember["group"],
        }));
        const idMap: Record<string, string> = {};
        for (const t of teamsData) {
          idMap[t.name] = t.id;
        }
        setTeamIdByName(idMap);
        setLiveMembers(mapped);
        const tabNames = [...teamsData.map((t) => t.name), "All Members"];
        setLiveTabs(tabNames);
        const firstTab = tabNames[0];
        if (firstTab && !tabNames.includes(activeGroup)) {
          setActiveGroup(firstTab);
        }
      } catch (err) {
        console.error("[TeamSection] Failed to load Supabase members:", err);
        if (mounted) {
          setLiveMembers(teamMembers);
          setLiveTabs([...departmentTabs]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [supabaseEnabled]);

  // Lazily load base64 avatars only for the active team tab (or progressively for All Members)
  useEffect(() => {
    if (!supabaseEnabled || liveMembers.length === 0) return;
    let cancelled = false;

    const loadTeamAvatars = async (teamId: string) => {
      const cacheKey = `${activeTenure}:${teamId}`;
      if (!teamId || loadedAvatarTeamsRef.current.has(cacheKey)) return;
      loadedAvatarTeamsRef.current.add(cacheKey);
      try {
        const map = await fetchSupabaseMemberAvatars({
          teamId,
          tenure: activeTenure,
          activeOnly: true,
        });
        if (!cancelled && Object.keys(map).length > 0) {
          setAvatarMap((prev) => ({ ...prev, ...map }));
        }
      } catch {
        loadedAvatarTeamsRef.current.delete(cacheKey);
      }
    };

    if (activeGroup === "All Members") {
      const teamIds = Object.values(teamIdByName).filter(
        (id) => !loadedAvatarTeamsRef.current.has(`${activeTenure}:${id}`)
      );
      (async () => {
        for (const tid of teamIds) {
          if (cancelled) break;
          await loadTeamAvatars(tid);
        }
      })();
    } else {
      const tid = teamIdByName[activeGroup];
      if (tid) void loadTeamAvatars(tid);
    }

    return () => {
      cancelled = true;
    };
  }, [supabaseEnabled, activeGroup, activeTenure, teamIdByName, liveMembers.length]);

  const availableTenures = useMemo(() => {
    const set = new Set<string>();
    for (const m of liveMembers) {
      set.add(m.tenure || "2026-27");
    }
    if (set.size === 0) set.add("2026-27");
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [liveMembers]);

  const tenureMembers = useMemo(() => {
    return liveMembers.filter((m) => (m.tenure || "2026-27") === activeTenure);
  }, [liveMembers, activeTenure]);

  const filteredMembers = useMemo(() => {
    return tenureMembers.filter((m) => {
      const matchesGroup = activeGroup === "All Members" ? true : m.group === activeGroup;

      const matchesSearch =
        searchQuery.trim() === "" ||
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.group.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesGroup && matchesSearch;
    });
  }, [tenureMembers, activeGroup, searchQuery]);

  return (
    <section id="team" className="w-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
        <div>
          <div className="flex items-center gap-3">
            <span className="size-8 rounded-xl border border-blue-200 bg-blue-50 flex items-center justify-center font-mono text-xs font-bold text-[#0052cc] shadow-sm">
              04
            </span>
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-[11px] font-mono uppercase tracking-[0.2em] text-[#0052cc]">
              <span className="size-1.5 rounded-full bg-[#0052cc]" />
              <span>CORE DOSSIER & ROSTER</span>
            </div>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tight text-slate-900 mt-3 leading-none">
            MEET THE TEAM
          </h1>
          <p className="text-xs sm:text-sm font-mono text-slate-600 mt-2 max-w-xl">
            The presidents, domain leads, machine learning researchers, and developers orchestrating
            DSC VIT Bhopal.
          </p>
        </div>

        {/* Real-time Search Box */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-[#0052cc]" />
          <input
            type="text"
            placeholder="Search member or role..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white border border-slate-200 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all shadow-sm"
          />
        </div>
      </div>

      {/* Tenure Switcher */}
      {availableTenures.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <span className="text-[11px] font-mono uppercase tracking-widest text-slate-500 mr-1">
            Tenure:
          </span>
          {availableTenures.map((t, idx) => {
            const isSelected = activeTenure === t;
            const count = liveMembers.filter((m) => (m.tenure || "2026-27") === t).length;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTenure(t)}
                className={`px-4 py-1.5 rounded-full text-xs font-mono font-bold transition-all cursor-pointer border ${
                  isSelected
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                }`}
              >
                {t} {idx === 0 ? "(Current)" : "(Alumni)"} · {count}
              </button>
            );
          })}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2.5 mb-10">
        {liveTabs.map((g) => {
          const count =
            g === "All Members"
              ? tenureMembers.length
              : tenureMembers.filter((m) => m.group === g).length;

          const isActive = activeGroup === g;

          return (
            <button
              key={g}
              onClick={() => setActiveGroup(g)}
              className={`px-4 py-2 rounded-full text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-all duration-300 cursor-pointer border ${
                isActive
                  ? "bg-[#0052cc] text-white border-[#0052cc] font-bold shadow-sm"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              <span>{g}</span>
              <span className={`ml-2 text-[10px] ${isActive ? "text-white/80" : "text-[#0052cc]"}`}>
                ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Members Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-xs font-mono text-slate-500">
          <RefreshCw className="size-4 animate-spin text-[#0052cc]" />
          <span>Loading club roster from database...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredMembers.map((m) => {
            const nameKey = m.name.trim().toLowerCase();
            const siblingWithAvatar = liveMembers.find(
              (other) =>
                other.id &&
                other.id !== m.id &&
                other.name.trim().toLowerCase() === nameKey &&
                Boolean(avatarMap[other.id])
            );
            const resolvedAvatar =
              m.avatarUrl ||
              (m.id ? avatarMap[m.id] : undefined) ||
              (siblingWithAvatar?.id ? avatarMap[siblingWithAvatar.id] : undefined);
            const initials = m.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || "")
              .join("");

            return (
              <div
                key={`${m.tenure || "2026-27"}-${m.group}-${m.name}-${m.role}`}
                onClick={() =>
                  setSelectedMember(resolvedAvatar ? { ...m, avatarUrl: resolvedAvatar } : m)
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedMember(resolvedAvatar ? { ...m, avatarUrl: resolvedAvatar } : m);
                  }
                }}
                className="group relative rounded-3xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between hover:border-blue-500 hover:shadow-[0_14px_38px_rgba(0,82,204,0.10)] hover:-translate-y-1 transition-all duration-300 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0052cc]"
              >
                {/* Large Portrait Photo Area (object-contain so full photo is visible on mobile without cropping) */}
                <div className="relative h-64 sm:h-60 w-full bg-gradient-to-br from-blue-50 via-slate-50 to-indigo-50 border-b border-slate-100 overflow-hidden flex items-center justify-center p-2">
                  {resolvedAvatar ? (
                    <img
                      src={resolvedAvatar}
                      alt={m.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-contain rounded-2xl group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2 select-none">
                      <div className="size-20 rounded-2xl bg-white border border-blue-200 shadow-sm flex items-center justify-center font-display text-2xl font-black text-[#0052cc] tracking-tight">
                        {initials || "DSC"}
                      </div>
                      <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                        Photo Pending
                      </span>
                    </div>
                  )}

                  <span className="absolute top-3.5 left-3.5 text-[10px] font-mono uppercase tracking-widest text-[#0052cc] font-bold bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-full border border-blue-200 shadow-xs">
                    {m.group.replace(" Team", "")}
                  </span>
                </div>

                {/* Member Details */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#0052cc] transition-colors truncate">
                      {m.name}
                    </h3>
                    <p className="text-xs font-mono text-[#0052cc] font-bold uppercase tracking-wider mt-0.5 truncate">
                      {m.role}
                    </p>
                    {m.bio && (
                      <p className="text-xs text-slate-600 mt-2.5 line-clamp-2 leading-relaxed">
                        {m.bio}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>{m.regNumber || "VIT BHOPAL"}</span>
                    <div className="flex items-center gap-2">
                      {m.linkedinUrl && (
                        <a
                          href={m.linkedinUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${m.name} LinkedIn`}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-[#0052cc] transition-colors"
                        >
                          <Linkedin className="size-3.5" />
                        </a>
                      )}
                      {m.githubUrl && (
                        <a
                          href={m.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${m.name} GitHub`}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors"
                        >
                          <Github className="size-3.5" />
                        </a>
                      )}
                      {!m.linkedinUrl && !m.githubUrl && (
                        <span className="text-blue-600 font-semibold">ACTIVE</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && filteredMembers.length === 0 && (
        <div className="text-center py-20 rounded-3xl border border-slate-200 bg-slate-50 my-8">
          <Users className="size-10 text-[#0052cc] mx-auto mb-3 opacity-60" />
          <h3 className="text-xl font-bold text-slate-900">No members matched</h3>
          <p className="text-xs font-mono text-slate-600 mt-2">
            Try adjusting your search criteria or selecting a different department tab.
          </p>
        </div>
      )}

      {/* Recruitment Callout */}
      <div className="mt-16 rounded-3xl border border-slate-200 bg-slate-50/70 p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left shadow-sm">
        <div className="space-y-2">
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-tight">
            WANT TO JOIN OUR ROSTER?
          </h3>
          <p className="text-xs sm:text-sm font-mono text-slate-600 max-w-xl">
            Core team applications are currently open across technical development, AI research,
            event ops, and creative design.
          </p>
        </div>

        <Link
          to="/join"
          className="inline-flex items-center gap-2 rounded-full bg-[#0052cc] px-8 py-3.5 text-xs font-mono font-bold tracking-wider text-white uppercase hover:bg-blue-700 hover:scale-[1.03] transition-all duration-300 shadow-md cursor-pointer shrink-0"
        >
          <span>APPLY FOR CORE TEAM</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {/* Member Spotlight Modal */}
      {selectedMember && (
        <ModalPortal>
          <div
            data-lenis-prevent
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overscroll-contain"
            onClick={() => setSelectedMember(null)}
          >
            <div
              ref={spotlightRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="spotlight-member-name"
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden focus:outline-none"
            >
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label="Close member profile"
                className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/90 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-white shadow-sm cursor-pointer"
              >
                <X className="size-4" />
              </button>

              {/* Full-size uncropped photo */}
              <div className="w-full max-h-80 bg-gradient-to-br from-blue-50 via-slate-50 to-indigo-50 border-b border-slate-200 flex items-center justify-center p-4">
                {selectedMember.avatarUrl ? (
                  <img
                    src={selectedMember.avatarUrl}
                    alt={selectedMember.name}
                    className="max-h-72 w-auto object-contain rounded-2xl"
                  />
                ) : (
                  <div className="py-10 flex flex-col items-center gap-2">
                    <div className="size-24 rounded-2xl bg-white border border-blue-200 shadow-sm flex items-center justify-center font-display text-3xl font-black text-[#0052cc]">
                      {selectedMember.name
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() || "")
                        .join("") || "DSC"}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest bg-blue-50 text-[#0052cc] border border-blue-200">
                    {selectedMember.group}
                  </span>
                  {selectedMember.regNumber && (
                    <span className="px-3 py-1 rounded-full text-[10px] font-mono bg-slate-100 text-slate-600">
                      {selectedMember.regNumber}
                    </span>
                  )}
                </div>

                <div>
                  <h2 id="spotlight-member-name" className="text-2xl font-display font-bold text-slate-900">
                    {selectedMember.name}
                  </h2>
                  <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#0052cc] mt-1">
                    {selectedMember.role}
                  </p>
                </div>

                {selectedMember.bio && (
                  <p className="text-sm text-slate-600 leading-relaxed">{selectedMember.bio}</p>
                )}

                {(sanitizeExternalUrl(selectedMember.linkedinUrl) ||
                  sanitizeExternalUrl(selectedMember.githubUrl)) && (
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-3">
                    {sanitizeExternalUrl(selectedMember.linkedinUrl) && (
                      <a
                        href={sanitizeExternalUrl(selectedMember.linkedinUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 text-[#0052cc] border border-blue-200 text-xs font-mono font-bold hover:bg-blue-100 transition-colors"
                      >
                        <Linkedin className="size-3.5" />
                        <span>LinkedIn</span>
                      </a>
                    )}
                    {sanitizeExternalUrl(selectedMember.githubUrl) && (
                      <a
                        href={sanitizeExternalUrl(selectedMember.githubUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 text-xs font-mono font-bold hover:bg-slate-200 transition-colors"
                      >
                        <Github className="size-3.5" />
                        <span>GitHub</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </section>
  );
};

export default TeamSection;
