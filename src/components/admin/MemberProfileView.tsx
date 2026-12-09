import React, { useState, useEffect } from "react";
import imageCompression from "browser-image-compression";
import {
  fetchMyMemberProfilesByEmail,
  updateMyMemberProfile,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { ClubMemberRecord } from "@/types/models";
import { Camera, CheckCircle2, AlertCircle, RefreshCw, User, Save, Award } from "lucide-react";

interface MemberProfileViewProps {
  userEmail: string;
  initialProfile?: ClubMemberRecord | null;
}

export const MemberProfileView: React.FC<MemberProfileViewProps> = ({
  userEmail,
  initialProfile = null,
}) => {
  const [profiles, setProfiles] = useState<ClubMemberRecord[]>(
    initialProfile ? [initialProfile] : []
  );
  const [selectedTenureId, setSelectedTenureId] = useState<string>(initialProfile?.id || "");
  const [syncAcrossTenures, setSyncAcrossTenures] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(!initialProfile);
  const [saving, setSaving] = useState<boolean>(false);
  const [avatarUrl, setAvatarUrl] = useState<string>(initialProfile?.avatarUrl || "");
  const [bio, setBio] = useState<string>(initialProfile?.bio || "");
  const [linkedinUrl, setLinkedinUrl] = useState<string>(initialProfile?.linkedinUrl || "");
  const [githubUrl, setGithubUrl] = useState<string>(initialProfile?.githubUrl || "");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const profile =
    profiles.find((p) => p.id === selectedTenureId) || profiles[0] || null;

  useEffect(() => {
    if (!isSupabaseConfigured() || !userEmail) {
      setLoading(false);
      return;
    }

    let mounted = true;
    if (!initialProfile) setLoading(true);
    fetchMyMemberProfilesByEmail(userEmail)
      .then((list) => {
        if (!mounted) return;
        const resolved = list.length > 0 ? list : initialProfile ? [initialProfile] : [];
        setProfiles(resolved);
        const first = resolved[0];
        if (first) {
          setSelectedTenureId((prev) => prev || first.id);
          setAvatarUrl(first.avatarUrl || "");
          setBio(first.bio || "");
          setLinkedinUrl(first.linkedinUrl || "");
          setGithubUrl(first.githubUrl || "");
        }
      })
      .catch((err) => {
        if (mounted) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load member profile.");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [userEmail, initialProfile]);

  const handleSelectTenure = (rec: ClubMemberRecord) => {
    setSelectedTenureId(rec.id);
    setAvatarUrl(rec.avatarUrl || "");
    setBio(rec.bio || "");
    setLinkedinUrl(rec.linkedinUrl || "");
    setGithubUrl(rec.githubUrl || "");
    setSuccessMsg("");
    setErrorMsg("");
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.2,
        maxWidthOrHeight: 600,
        useWebWorker: true,
      });
      const reader = new FileReader();
      reader.onload = () => {
        setAvatarUrl(reader.result as string);
      };
      reader.readAsDataURL(compressed);
    } catch {
      setErrorMsg("Could not process photo. Please choose another image.");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const updated = await updateMyMemberProfile(profile.id, {
        avatarUrl,
        bio,
        linkedinUrl,
        githubUrl,
      });

      let updatedList = profiles.map((p) => (p.id === updated.id ? updated : p));
      if (syncAcrossTenures && profiles.length > 1) {
        const others = profiles.filter((p) => p.id !== profile.id);
        const synced = await Promise.all(
          others.map((other) =>
            updateMyMemberProfile(other.id, {
              avatarUrl,
              linkedinUrl,
              githubUrl,
            })
          )
        );
        const syncedMap = new Map(synced.map((s) => [s.id, s]));
        updatedList = updatedList.map((p) => syncedMap.get(p.id) || p);
      }

      setProfiles(updatedList);
      setSuccessMsg(
        syncAcrossTenures && profiles.length > 1
          ? "Profile updated and photo/links synced across all your tenures!"
          : "Profile updated! Your photo and details are now live on the Members page."
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update profile. Make sure RLS self-update policy is enabled."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-400 font-mono text-xs flex items-center justify-center gap-2">
        <RefreshCw className="size-4 animate-spin text-cyan-400" />
        <span>Loading your member profile...</span>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-6 rounded-2xl bg-white/5 border border-white/10 text-xs text-slate-300">
        No club roster profile found linked to <strong>{userEmail}</strong>. Ask your Team Lead or Panel Admin to add your email in <strong>Teams &amp; Members</strong>.
      </div>
    );
  }

  const displayAvatar =
    avatarUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.fullName)}&background=0f172a&color=22d3ee&bold=true&size=256`;

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-left">
      {profiles.length > 1 && (
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-cyan-500/25 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono font-bold text-cyan-400 flex items-center gap-1.5">
              <Award className="size-4" />
              <span>Your Club Tenures ({profiles.length})</span>
            </span>
            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={syncAcrossTenures}
                onChange={(e) => setSyncAcrossTenures(e.target.checked)}
                className="rounded border-white/20 bg-slate-950 text-cyan-500"
              />
              <span>Sync photo &amp; links across all tenures</span>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {profiles.map((rec) => {
              const active = rec.id === profile.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => handleSelectTenure(rec)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono border transition-colors cursor-pointer text-left ${
                    active
                      ? "bg-cyan-500 text-slate-950 border-cyan-500 font-bold"
                      : "bg-slate-950/70 text-slate-300 border-white/10 hover:border-white/25"
                  }`}
                >
                  <div>{rec.tenure || "2026-27"}</div>
                  <div className={`text-[10px] ${active ? "text-slate-900" : "text-slate-400"}`}>
                    {rec.title} • {rec.teamName}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="p-6 rounded-2xl bg-slate-900/90 border border-white/10 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative group shrink-0">
          <img
            src={displayAvatar}
            alt={profile.fullName}
            className="size-24 rounded-2xl object-cover border-2 border-cyan-500/40 bg-slate-950"
          />
          <label
            htmlFor="member-avatar-upload"
            className="absolute -bottom-2 -right-2 size-8 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shadow-lg cursor-pointer hover:bg-cyan-400 transition-colors"
            title="Upload profile photo"
          >
            <Camera className="size-4" />
            <input
              id="member-avatar-upload"
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="text-center sm:text-left min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              {profile.title}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-slate-300">
              {profile.teamName}
            </span>
          </div>
          <h3 className="text-xl font-bold text-white">{profile.fullName}</h3>
          <p className="text-xs font-mono text-slate-400">{profile.email}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            Click the camera icon to upload your profile photo for the public Members page.
          </p>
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

      <form
        onSubmit={handleSaveProfile}
        className="p-6 rounded-2xl bg-slate-900/80 border border-white/10 space-y-4 text-xs"
      >
        <h4 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
          <User className="size-4" /> Edit My Profile Details
        </h4>

        <div>
          <label className="text-[11px] text-slate-400 block mb-1">Short Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="AI/ML enthusiast, full-stack builder..."
            className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">LinkedIn URL</label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/..."
              className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">GitHub URL</label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? <RefreshCw className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            <span>{saving ? "Saving..." : "Save Profile & Photo"}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
