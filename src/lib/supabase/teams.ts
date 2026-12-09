import { getSupabaseClient } from "./client";
import { cachedQuery, invalidateCachePrefix } from "./cache";
import type { ClubTeam, DomainQuestion } from "@/types/models";

interface SupabaseTeamRow {
  id: string;
  slug: string;
  name: string;
  short_code: string | null;
  description: string | null;
  skills: string[] | null;
  is_recruitable: boolean;
  is_active: boolean;
  display_order: number;
  hiring_questions: DomainQuestion[] | null;
  created_at: string;
  updated_at: string;
}

function mapTeamRow(row: SupabaseTeamRow): ClubTeam {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortCode: row.short_code ?? undefined,
    description: row.description ?? "",
    skills: Array.isArray(row.skills) ? row.skills : [],
    isRecruitable: row.is_recruitable,
    isActive: row.is_active,
    displayOrder: row.display_order,
    questions: Array.isArray(row.hiring_questions) ? row.hiring_questions : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function fetchSupabaseTeams(options?: {
  activeOnly?: boolean;
  recruitableOnly?: boolean;
}): Promise<ClubTeam[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const activeOnly = Boolean(options?.activeOnly);
  const recruitableOnly = Boolean(options?.recruitableOnly);

  return cachedQuery(
    `teams:list:${activeOnly}:${recruitableOnly}`,
    async () => {
      let q = supabase.from("teams").select("*").order("display_order", { ascending: true });
      if (activeOnly) q = q.eq("is_active", true);
      if (recruitableOnly) q = q.eq("is_recruitable", true);

      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data as SupabaseTeamRow[]).map(mapTeamRow);
    },
    120_000
  );
}

export interface UpsertSupabaseTeamInput {
  id?: string | undefined;
  name: string;
  shortCode?: string | undefined;
  description: string;
  skills: string[];
  isRecruitable: boolean;
  isActive: boolean;
  displayOrder: number;
  questions: DomainQuestion[];
}

export async function saveSupabaseTeam(input: UpsertSupabaseTeamInput): Promise<ClubTeam> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const payload = {
    slug: slugify(input.name),
    name: input.name.trim(),
    short_code: input.shortCode?.trim() || null,
    description: input.description.trim(),
    skills: input.skills.filter(Boolean),
    is_recruitable: input.isRecruitable,
    is_active: input.isActive,
    display_order: Number(input.displayOrder) || 10,
    hiring_questions: input.questions || [],
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    const { data, error } = await supabase
      .from("teams")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    invalidateCachePrefix("teams:");
    return mapTeamRow(data as SupabaseTeamRow);
  }

  const { data, error } = await supabase.from("teams").insert(payload).select("*").single();
  if (error) throw new Error(error.message);
  invalidateCachePrefix("teams:");
  return mapTeamRow(data as SupabaseTeamRow);
}

export async function deleteSupabaseTeam(teamId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("teams").delete().eq("id", teamId);
  if (error) throw new Error(error.message);
  invalidateCachePrefix("teams:");
}
