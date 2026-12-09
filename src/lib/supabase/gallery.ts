import { getSupabaseClient } from "./client";
import { cachedQuery, invalidateCachePrefix } from "./cache";
import type { GalleryItemRecord } from "@/types/models";

interface SupabaseGalleryRow {
  id: string;
  title: string;
  category: string;
  image_url: string;
  grid_span: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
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
      return (data as SupabaseGalleryRow[]).map((r) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        imageUrl: r.image_url,
        span: r.grid_span,
        displayOrder: r.display_order,
        isActive: r.is_active,
        createdAt: r.created_at,
      }));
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

export async function deleteSupabaseGalleryItem(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("gallery_items").delete().eq("id", id);
  if (error) throw new Error(error.message);
  invalidateCachePrefix("gallery:");
}
