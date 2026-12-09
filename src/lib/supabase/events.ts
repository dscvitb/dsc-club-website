import { getSupabaseClient } from "./client";
import { cachedQuery } from "./cache";
import { fetchSupabaseTeams } from "./teams";
import type { CentralizedClubEvent, EventStatus, LeadDomain, RoleType } from "@/types/models";

interface SupabaseEventRow {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  category: string;
  status: EventStatus;
  team_id: string | null;
  start_date: string;
  end_date: string;
  time_display: string;
  venue: string;
  mode: string;
  speaker: string | null;
  description: string;
  long_bio: string;
  max_capacity: number;
  current_registrations: number;
  registration_deadline: string;
  is_registration_open: boolean;
  external_registration_url: string | null;
  poster_url: string | null;
  registration_fee: number;
  created_by_email: string;
  created_by_name: string;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  teams?: { id: string; name: string } | null;
}

function mapEventRow(row: SupabaseEventRow): CentralizedClubEvent {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline ?? undefined,
    category: row.category,
    status: row.status,
    domainScope: (row.teams?.name as LeadDomain) || "Panel",
    startDate: row.start_date,
    endDate: row.end_date,
    timeDisplay: row.time_display,
    venue: row.venue,
    mode: row.mode,
    speaker: row.speaker ?? undefined,
    description: row.description,
    longBio: row.long_bio,
    maxCapacity: row.max_capacity,
    currentRegistrations: row.current_registrations,
    registrationDeadline: row.registration_deadline,
    isRegistrationOpen: row.is_registration_open,
    externalRegistrationUrl: row.external_registration_url ?? undefined,
    posterUrl: row.poster_url ?? undefined,
    registrationFee: row.registration_fee,
    createdBy: {
      uid: row.created_by_email,
      email: row.created_by_email,
      name: row.created_by_name || row.created_by_email,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at ?? undefined,
    archivedAt: row.archived_at ?? undefined,
  };
}

export async function fetchSupabasePublicEvents(
  status: "published" | "archived" = "published"
): Promise<CentralizedClubEvent[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  return cachedQuery(
    `events:public:${status}`,
    async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*, teams(id, name)")
        .eq("status", status)
        .order("start_date", { ascending: true });

      if (error) throw new Error(error.message);
      return (data as SupabaseEventRow[]).map(mapEventRow);
    },
    60_000
  );
}

export async function fetchSupabaseAdminEvents(
  userRole: RoleType,
  leadDomain: LeadDomain
): Promise<CentralizedClubEvent[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("events")
    .select("*, teams(id, name)")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  const mapped = (data as SupabaseEventRow[]).map(mapEventRow);

  if (userRole === "team_lead" && leadDomain && leadDomain !== "None") {
    return mapped.filter((e) => e.domainScope === leadDomain);
  }
  return mapped;
}

export async function createSupabaseEventDraft(
  input: Omit<
    CentralizedClubEvent,
    "id" | "status" | "currentRegistrations" | "createdAt" | "updatedAt" | "publishedAt" | "archivedAt"
  >
): Promise<CentralizedClubEvent> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const teams = await fetchSupabaseTeams();
  const matchedTeam =
    teams.find((t) => t.name.toLowerCase() === String(input.domainScope).toLowerCase()) ||
    teams.find((t) => t.slug === "panel") ||
    teams[0];

  const payload = {
    slug: input.slug.trim(),
    title: input.title.trim(),
    tagline: input.tagline?.trim() || null,
    category: input.category,
    status: "draft" as const,
    team_id: matchedTeam?.id || null,
    start_date: input.startDate,
    end_date: input.endDate,
    time_display: input.timeDisplay,
    venue: input.venue,
    mode: input.mode || "In-Person",
    speaker: input.speaker?.trim() || null,
    description: input.description,
    long_bio: input.longBio,
    max_capacity: input.maxCapacity,
    current_registrations: 0,
    registration_deadline: input.registrationDeadline,
    is_registration_open: input.isRegistrationOpen !== false,
    external_registration_url: input.externalRegistrationUrl?.trim() || null,
    poster_url: input.posterUrl || null,
    registration_fee: input.registrationFee ?? 0,
    created_by_email: input.createdBy.email,
    created_by_name: input.createdBy.name || input.createdBy.email,
  };

  const { data, error } = await supabase
    .from("events")
    .insert(payload)
    .select("*, teams(id, name)")
    .single();

  if (error) throw new Error(error.message);
  return mapEventRow(data as SupabaseEventRow);
}

export async function updateSupabaseEventDraft(
  eventId: string,
  updates: Partial<CentralizedClubEvent>
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.title !== undefined) payload["title"] = updates.title;
  if (updates.slug !== undefined) payload["slug"] = updates.slug;
  if (updates.tagline !== undefined) payload["tagline"] = updates.tagline || null;
  if (updates.category !== undefined) payload["category"] = updates.category;
  if (updates.startDate !== undefined) payload["start_date"] = updates.startDate;
  if (updates.endDate !== undefined) payload["end_date"] = updates.endDate;
  if (updates.timeDisplay !== undefined) payload["time_display"] = updates.timeDisplay;
  if (updates.venue !== undefined) payload["venue"] = updates.venue;
  if (updates.mode !== undefined) payload["mode"] = updates.mode;
  if (updates.speaker !== undefined) payload["speaker"] = updates.speaker || null;
  if (updates.description !== undefined) payload["description"] = updates.description;
  if (updates.longBio !== undefined) payload["long_bio"] = updates.longBio;
  if (updates.maxCapacity !== undefined) payload["max_capacity"] = updates.maxCapacity;
  if (updates.registrationDeadline !== undefined) {
    payload["registration_deadline"] = updates.registrationDeadline;
  }
  if (updates.isRegistrationOpen !== undefined) {
    payload["is_registration_open"] = updates.isRegistrationOpen;
  }
  if (updates.externalRegistrationUrl !== undefined) {
    payload["external_registration_url"] = updates.externalRegistrationUrl || null;
  }
  if (updates.posterUrl !== undefined) {
    payload["poster_url"] = updates.posterUrl || null;
  }
  if (updates.registrationFee !== undefined) {
    payload["registration_fee"] = updates.registrationFee;
  }
  if (updates.domainScope !== undefined) {
    const teams = await fetchSupabaseTeams();
    const matched = teams.find(
      (t) => t.name.toLowerCase() === String(updates.domainScope).toLowerCase()
    );
    if (matched) payload["team_id"] = matched.id;
  }

  const { error } = await supabase.from("events").update(payload).eq("id", eventId);
  if (error) throw new Error(error.message);
}

export async function transitionSupabaseEventStatus(
  eventId: string,
  nextStatus: EventStatus
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    status: nextStatus,
    updated_at: now,
  };
  if (nextStatus === "published") payload["published_at"] = now;
  if (nextStatus === "archived") payload["archived_at"] = now;

  const { error } = await supabase.from("events").update(payload).eq("id", eventId);
  if (error) throw new Error(error.message);
}

export async function deleteSupabaseEvent(eventId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) throw new Error(error.message);
}
