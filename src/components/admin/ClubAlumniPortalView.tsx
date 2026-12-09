import React from "react";
import type { ClubMemberRecord } from "@/types/models";
import { MemberProfileView } from "./MemberProfileView";
import { Award } from "lucide-react";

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
  const isAlumni = (initialProfile.tenure || "2026-27") !== "2026-27";

  return (
    <div className="admin-page-container max-w-4xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/10 pb-6 mb-8">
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
            {isAlumni ? "Club Alumni Profile" : "DSC Member Profile"}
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

      <MemberProfileView userEmail={userEmail} initialProfile={initialProfile} />
    </div>
  );
};
