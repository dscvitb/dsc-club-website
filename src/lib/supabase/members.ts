import { getSupabaseClient } from "./client";
import { cachedQuery, invalidateCachePrefix } from "./cache";
import type { ClubMemberRecord, MemberPosition } from "@/types/models";

const MEMBER_PUBLIC_SELECT =
  "id, full_name, team_id, position, title, bio, linkedin_url, github_url, tenure, display_order, is_active, joined_at, updated_at, teams(id, name, slug)";
const MEMBER_LITE_SELECT =
  "id, full_name, email, reg_number, team_id, position, title, bio, linkedin_url, github_url, tenure, display_order, is_active, joined_at, updated_at, teams(id, name, slug)";
const MEMBER_FULL_SELECT = "*, teams(id, name, slug)";

interface SupabaseMemberRow {
  id: string;
  full_name: string;
  email: string | null;
  reg_number: string | null;
  team_id: string;
  position: MemberPosition;
  title: string;
  bio: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  avatar_url: string | null;
  tenure?: string | null;
  display_order: number;
  is_active: boolean;
  joined_at: string;
  updated_at: string;
  teams?: { id: string; name: string; slug: string } | null;
}

function mapMemberRow(row: SupabaseMemberRow): ClubMemberRecord {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email ?? undefined,
    regNumber: row.reg_number ?? undefined,
    teamId: row.team_id,
    teamName: row.teams?.name ?? "Unknown Team",
    position: row.position,
    title: row.title,
    bio: row.bio ?? undefined,
    linkedinUrl: row.linkedin_url ?? undefined,
    githubUrl: row.github_url ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
    tenure: row.tenure || "2026-27",
    displayOrder: row.display_order,
    isActive: row.is_active,
    joinedAt: row.joined_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchSupabaseMembers(options?: {
  activeOnly?: boolean;
  teamId?: string;
  tenure?: string;
  includeAvatars?: boolean;
}): Promise<ClubMemberRecord[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const activeOnly = Boolean(options?.activeOnly);
  const teamId = options?.teamId || "all";
  const tenure = options?.tenure || "all";
  const includeAvatars = options?.includeAvatars !== false;
  const cacheKey = `members:list:${activeOnly}:${teamId}:${tenure}:${includeAvatars}`;

  return cachedQuery(
    cacheKey,
    async () => {
      const selectCols = includeAvatars
        ? MEMBER_FULL_SELECT
        : activeOnly
        ? MEMBER_PUBLIC_SELECT
        : MEMBER_LITE_SELECT;
      let q = supabase
        .from("club_members")
        .select(selectCols)
        .order("display_order", { ascending: true })
        .order("full_name", { ascending: true });

      if (activeOnly) q = q.eq("is_active", true);
      if (options?.teamId) q = q.eq("team_id", options.teamId);
      if (options?.tenure) q = q.eq("tenure", options.tenure);

      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data as unknown as SupabaseMemberRow[]).map(mapMemberRow);
    },
    120_000
  );
}

export async function fetchSupabaseMemberAvatars(options?: {
  teamId?: string;
  tenure?: string;
  activeOnly?: boolean;
}): Promise<Record<string, string>> {
  const supabase = getSupabaseClient();
  if (!supabase) return {};

  const activeOnly = options?.activeOnly !== false;
  const teamId = options?.teamId || "all";
  const tenure = options?.tenure || "all";
  const cacheKey = `members:avatars:${activeOnly}:${teamId}:${tenure}`;

  return cachedQuery(
    cacheKey,
    async () => {
      let q = supabase
        .from("club_members")
        .select("id, avatar_url")
        .not("avatar_url", "is", null);

      if (activeOnly) q = q.eq("is_active", true);
      if (options?.teamId) q = q.eq("team_id", options.teamId);
      if (options?.tenure) q = q.eq("tenure", options.tenure);

      const { data, error } = await q;
      if (error) throw new Error(error.message);
      const map: Record<string, string> = {};
      for (const row of (data as Array<{ id: string; avatar_url: string | null }>) || []) {
        if (row.avatar_url) {
          map[row.id] = row.avatar_url;
        }
      }
      return map;
    },
    300_000
  );
}

export async function fetchSupabaseMemberCount(options?: {
  activeOnly?: boolean;
}): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) return 0;

  const activeOnly = Boolean(options?.activeOnly);
  return cachedQuery(
    `members:count:${activeOnly}`,
    async () => {
      let q = supabase.from("club_members").select("id", { count: "exact", head: true });
      if (activeOnly) q = q.eq("is_active", true);
      const { count, error } = await q;
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    120_000
  );
}

export interface UpsertSupabaseMemberInput {
  id?: string | undefined;
  fullName: string;
  email?: string | undefined;
  regNumber?: string | undefined;
  teamId: string;
  position: MemberPosition;
  title: string;
  bio?: string | undefined;
  linkedinUrl?: string | undefined;
  githubUrl?: string | undefined;
  tenure?: string | undefined;
  displayOrder?: number | undefined;
  isActive?: boolean | undefined;
}

export async function saveSupabaseMember(
  input: UpsertSupabaseMemberInput
): Promise<ClubMemberRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const defaultOrder =
    input.position === "Faculty Coordinator"
      ? 1
      : input.position === "Panel"
      ? 5
      : input.position === "Lead"
      ? 10
      : input.position === "Co-Lead"
      ? 20
      : 30;

  const payload = {
    full_name: input.fullName.trim(),
    email: input.email?.trim().toLowerCase() || null,
    reg_number: input.regNumber?.trim().toUpperCase() || null,
    team_id: input.teamId,
    position: input.position,
    title: input.title.trim() || input.position,
    bio: input.bio?.trim() || "",
    linkedin_url: input.linkedinUrl?.trim() || null,
    github_url: input.githubUrl?.trim() || null,
    tenure: input.tenure?.trim() || "2026-27",
    display_order: input.displayOrder ?? defaultOrder,
    is_active: input.isActive !== false,
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    const { data, error } = await supabase
      .from("club_members")
      .update(payload)
      .eq("id", input.id)
      .select("*, teams(id, name, slug)")
      .single();
    if (error) throw new Error(error.message);
    invalidateCachePrefix("members:");
    return mapMemberRow(data as SupabaseMemberRow);
  }

  const { data, error } = await supabase
    .from("club_members")
    .insert(payload)
    .select("*, teams(id, name, slug)")
    .single();
  if (error) throw new Error(error.message);
  invalidateCachePrefix("members:");
  return mapMemberRow(data as SupabaseMemberRow);
}

export async function deleteSupabaseMember(memberId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("club_members").delete().eq("id", memberId);
  if (error) throw new Error(error.message);
  invalidateCachePrefix("members:");
}

export async function fetchMyMemberProfilesByEmail(
  email: string
): Promise<ClubMemberRecord[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !email) return [];

  const { data, error } = await supabase
    .from("club_members")
    .select("*, teams(id, name, slug)")
    .ilike("email", email.trim())
    .eq("is_active", true)
    .order("tenure", { ascending: false });

  if (error || !data) return [];
  return (data as SupabaseMemberRow[]).map(mapMemberRow);
}

export async function fetchMyMemberProfileByEmail(
  email: string
): Promise<ClubMemberRecord | null> {
  const profiles = await fetchMyMemberProfilesByEmail(email);
  return profiles[0] ?? null;
}

export async function updateMyMemberProfile(
  memberId: string,
  updates: {
    avatarUrl?: string | undefined;
    bio?: string | undefined;
    linkedinUrl?: string | undefined;
    githubUrl?: string | undefined;
  }
): Promise<ClubMemberRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.avatarUrl !== undefined) payload["avatar_url"] = updates.avatarUrl || null;
  if (updates.bio !== undefined) payload["bio"] = updates.bio.trim();
  if (updates.linkedinUrl !== undefined) payload["linkedin_url"] = updates.linkedinUrl.trim() || null;
  if (updates.githubUrl !== undefined) payload["github_url"] = updates.githubUrl.trim() || null;

  const { data, error } = await supabase
    .from("club_members")
    .update(payload)
    .eq("id", memberId)
    .select("*, teams(id, name, slug)")
    .single();

  if (error) throw new Error(error.message);
  invalidateCachePrefix("members:");
  return mapMemberRow(data as SupabaseMemberRow);
}
