import { getSupabaseClient } from "./client";
import { cachedQuery, invalidateCachePrefix } from "./cache";
import type { GalleryItemRecord } from "@/types/models";

interface SupabaseGalleryRow {
  id: string;
  title: string;
  category: string;
  image_url?: string;
  grid_span: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

const GALLERY_LITE_SELECT = "id, title, category, grid_span, display_order, is_active, created_at";

function mapGalleryRow(r: SupabaseGalleryRow): GalleryItemRecord {
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    imageUrl: r.image_url || "",
    span: r.grid_span,
    displayOrder: r.display_order,
    isActive: r.is_active,
    createdAt: r.created_at,
  };
}

/**
 * Fetches gallery metadata WITHOUT heavy base64 image_url payloads (~4 KB instead of 12+ MB).
 */
export async function fetchSupabaseGalleryMetadata(
  activeOnly = true
): Promise<GalleryItemRecord[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  return cachedQuery(
    `gallery:meta:${activeOnly}`,
    async () => {
      let q = supabase
        .from("gallery_items")
        .select(GALLERY_LITE_SELECT)
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: false });
      if (activeOnly) q = q.eq("is_active", true);

      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data as SupabaseGalleryRow[]).map(mapGalleryRow);
    },
    120_000
  );
}

/**
 * Fetches image_url strings for a small batch of gallery item IDs.
 */
export async function fetchSupabaseGalleryImagesByIds(
  ids: string[]
): Promise<Record<string, string>> {
  const supabase = getSupabaseClient();
  if (!supabase || ids.length === 0) return {};

  const sortedKey = [...ids].sort().join(",");
  return cachedQuery(
    `gallery:imgs:${sortedKey}`,
    async () => {
      const { data, error } = await supabase
        .from("gallery_items")
        .select("id, image_url")
        .in("id", ids);
      if (error) throw new Error(error.message);
      const map: Record<string, string> = {};
      for (const row of (data as Array<{ id: string; image_url: string | null }>) || []) {
        if (row.image_url) {
          map[row.id] = row.image_url;
        }
      }
      return map;
    },
    300_000
  );
}

export async function fetchSupabaseGalleryItems(activeOnly = true): Promise<GalleryItemRecord[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  return cachedQuery(
    `gallery:list:${activeOnly}`,
    async () => {
      let q = supabase
        .from("gallery_items")
        .select("*")
        .order("display_order", { ascending: true });
      if (activeOnly) q = q.eq("is_active", true);

      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data as SupabaseGalleryRow[]).map(mapGalleryRow);
    },
    120_000
  );
}

export async function saveSupabaseGalleryItem(input: {
  id?: string;
  title: string;
  category: string;
  imageUrl: string;
  span?: string;
  displayOrder?: number;
  isActive?: boolean;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const payload = {
    title: input.title.trim(),
    category: input.category.trim().toUpperCase(),
    image_url: input.imageUrl.trim(),
    grid_span: input.span || "col-span-1 md:col-span-1 md:row-span-1",
    display_order: input.displayOrder ?? 10,
    is_active: input.isActive !== false,
  };

  if (input.id) {
    const { error } = await supabase.from("gallery_items").update(payload).eq("id", input.id);
    if (error) throw new Error(error.message);
    invalidateCachePrefix("gallery:");
    return;
  }

  const { error } = await supabase.from("gallery_items").insert(payload);
  if (error) throw new Error(error.message);
  invalidateCachePrefix("gallery:");
}

export async function saveSupabaseGalleryItemsBulk(
  inputs: Array<{
    title: string;
    category: string;
    imageUrl: string;
    displayOrder?: number;
  }>
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  if (inputs.length === 0) return;

  const payloads = inputs.map((input, idx) => ({
    title: input.title.trim(),
    category: input.category.trim().toUpperCase(),
    image_url: input.imageUrl.trim(),
    grid_span: "col-span-1 md:col-span-1 md:row-span-1",
    display_order: input.displayOrder ?? idx + 1,
    is_active: true,
  }));

  const { error } = await supabase.from("gallery_items").insert(payloads);
  if (error) throw new Error(error.message);
  invalidateCachePrefix("gallery:");
}

export async function deleteSupabaseGalleryItem(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("gallery_items").delete().eq("id", id);
  if (error) throw new Error(error.message);
  invalidateCachePrefix("gallery:");
}
