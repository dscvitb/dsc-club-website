import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import imageCompression from "browser-image-compression";
import {
  isSupabaseConfigured,
  fetchSupabaseGalleryMetadata,
  fetchSupabaseGalleryImagesByIds,
  saveSupabaseGalleryItemsBulk,
  deleteSupabaseGalleryItem,
  fetchSupabaseAdminEvents,
} from "@/lib/supabase";
import type { CentralizedClubEvent, GalleryItemRecord, RoleType } from "@/types/models";
import { Camera, Plus, Trash2, RefreshCw, CheckCircle2, AlertCircle, Calendar } from "lucide-react";

interface GalleryAdminViewProps {
  userRole: RoleType;
  leadDomain?: string;
}

const NEW_EVENT_OPTION = "__NEW_EVENT__";
const BATCH_SIZE = 6;

export const GalleryAdminView: React.FC<GalleryAdminViewProps> = ({ userRole, leadDomain = "" }) => {
  const isSuperAdmin = userRole === "super_admin";
  const isPhotographyLead =
    userRole === "team_lead" && String(leadDomain).toLowerCase().includes("photography");
  const canManagePhotos = isSuperAdmin || isPhotographyLead;
  const supabaseEnabled = isSupabaseConfigured();

  const [items, setItems] = useState<GalleryItemRecord[]>([]);
  const [imageMap, setImageMap] = useState<Record<string, string>>({});
  const [events, setEvents] = useState<CentralizedClubEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Event-first selection
  const [selectedEventOption, setSelectedEventOption] = useState<string>("");
  const [customEventName, setCustomEventName] = useState<string>("");
  const [category, setCategory] = useState("HACKATHON");
  const [queuedImages, setQueuedImages] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [filterEvent, setFilterEvent] = useState<string>("ALL");
  const loadedIdsRef = useRef<Set<string>>(new Set());

  const loadData = useCallback(async () => {
    if (!supabaseEnabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [galMeta, evtList] = await Promise.all([
        fetchSupabaseGalleryMetadata(false),
        fetchSupabaseAdminEvents("super_admin", "None"),
      ]);
      setItems(galMeta);
      setEvents(evtList);

      const firstGalleryEvent = galMeta[0]?.title?.trim();
      const firstClubEvent = evtList[0]?.title?.trim();
      setSelectedEventOption((prev) => prev || firstGalleryEvent || firstClubEvent || NEW_EVENT_OPTION);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load gallery items.");
    } finally {
      setLoading(false);
    }
  }, [supabaseEnabled]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Unique event names combining existing gallery events + club events
  const availableEventNames = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.title.trim()) set.add(item.title.trim());
    }
    for (const evt of events) {
      if (evt.title.trim()) set.add(evt.title.trim());
    }
    return Array.from(set);
  }, [items, events]);

  const activeUploadEventName =
    selectedEventOption === NEW_EVENT_OPTION ? customEventName.trim() : selectedEventOption.trim();

  const filteredItems = useMemo(() => {
    if (filterEvent === "ALL") return items;
    return items.filter((item) => item.title.trim() === filterEvent);
  }, [items, filterEvent]);

  // Load images in small batches for the currently filtered view
  useEffect(() => {
    if (filteredItems.length === 0) return;
    let cancelled = false;
    const missing = filteredItems.map((i) => i.id).filter((id) => !loadedIdsRef.current.has(id));
    if (missing.length === 0) return;

    (async () => {
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        if (cancelled) break;
        const batch = missing.slice(i, i + BATCH_SIZE);
        batch.forEach((id) => loadedIdsRef.current.add(id));
        try {
          const imgs = await fetchSupabaseGalleryImagesByIds(batch);
          if (!cancelled && Object.keys(imgs).length > 0) {
            setImageMap((prev) => ({ ...prev, ...imgs }));
          }
        } catch {
          batch.forEach((id) => loadedIdsRef.current.delete(id));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [filteredItems]);

  const handleEventSelectChange = (val: string) => {
    setSelectedEventOption(val);
    if (val !== NEW_EVENT_OPTION) {
      setFilterEvent(val);
      const matchedItem = items.find((i) => i.title.trim() === val);
      if (matchedItem?.category) {
        setCategory(matchedItem.category);
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg("");
    setCompressing(true);

    try {
      const processed: Array<{ name: string; dataUrl: string }> = [];
      for (const file of files) {
        const compressed = await imageCompression(file, {
          maxSizeMB: 0.18,
          maxWidthOrHeight: 1400,
          fileType: "image/webp",
          useWebWorker: true,
        });
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error("Read failed"));
          reader.readAsDataURL(compressed);
        });
        processed.push({ name: file.name, dataUrl });
      }
      setQueuedImages((prev) => [...prev, ...processed]);
    } catch {
      setErrorMsg("Failed to compress one or more images. Please try smaller photos.");
    } finally {
      setCompressing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManagePhotos) return;
    setErrorMsg("");
    setSuccessMsg("");

    if (!activeUploadEventName) {
      setErrorMsg("Please select or enter an event name first.");
      return;
    }
    if (queuedImages.length === 0) {
      setErrorMsg("Please select at least one photo to upload.");
      return;
    }

    setSubmitting(true);
    try {
      const baseOrder = items.length + 1;
      await saveSupabaseGalleryItemsBulk(
        queuedImages.map((img, idx) => ({
          title: activeUploadEventName,
          category: category.trim() || "EVENT",
          imageUrl: img.dataUrl,
          displayOrder: baseOrder + idx,
        }))
      );
      setSuccessMsg(
        `Published ${queuedImages.length} photo${queuedImages.length > 1 ? "s" : ""} under "${activeUploadEventName}"!`
      );
      setQueuedImages([]);
      setFilterEvent(activeUploadEventName);
      if (selectedEventOption === NEW_EVENT_OPTION) {
        setSelectedEventOption(activeUploadEventName);
        setCustomEventName("");
      }
      loadedIdsRef.current.clear();
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload photos.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: GalleryItemRecord) => {
    if (!canManagePhotos) return;
    if (!confirm(`Remove this photo from "${item.title}"?`)) return;
    try {
      await deleteSupabaseGalleryItem(item.id);
      setSuccessMsg(`Removed photo from "${item.title}".`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete photo.");
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="p-5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-3">
        <Camera className="size-5 text-cyan-400 mt-0.5 shrink-0" />
        <div>
          <h3 className="text-sm font-bold text-white mb-1">
            Event-Wise Gallery &amp; Photo Upload
          </h3>
          <p className="text-xs text-slate-400">
            Select an event first (e.g. ORIGIN&apos;26), then upload one or multiple photos. Visitors on{" "}
            <code className="text-cyan-300">/gallery</code> can filter and browse photos by event.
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

      {canManagePhotos && (
        <form onSubmit={handleSave} className="p-5 sm:p-6 rounded-2xl bg-slate-900/80 border border-white/10 space-y-4">
          <h4 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
            <Plus className="size-4" /> Step 1: Select Event &amp; Upload Photos
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">1. Select Event *</label>
              <select
                value={selectedEventOption}
                onChange={(e) => handleEventSelectChange(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
              >
                {availableEventNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                <option value={NEW_EVENT_OPTION}>+ Create New Event Name</option>
              </select>

              {selectedEventOption === NEW_EVENT_OPTION && (
                <input
                  type="text"
                  value={customEventName}
                  onChange={(e) => setCustomEventName(e.target.value)}
                  placeholder="e.g. ORIGIN'26 or ZENITH'26"
                  required
                  className="mt-2 w-full bg-slate-950 border border-cyan-500/40 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">2. Event Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
              >
                <option value="HACKATHON">HACKATHON</option>
                <option value="WORKSHOP">WORKSHOP</option>
                <option value="TECH TALK">TECH TALK</option>
                <option value="BOOTCAMP">BOOTCAMP</option>
                <option value="TEAM">TEAM</option>
                <option value="EVENT">EVENT</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">
                3. Select Photos (Multi-upload, auto-optimized) *
              </label>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileUpload}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-cyan-500/20 file:text-cyan-300 hover:file:bg-cyan-500/30 cursor-pointer"
              />
              {compressing && (
                <p className="text-[10px] text-cyan-400 mt-1 font-mono flex items-center gap-1">
                  <RefreshCw className="size-3 animate-spin" /> Optimizing images to WebP...
                </p>
              )}
              {queuedImages.length > 0 && !compressing && (
                <p className="text-[10px] text-emerald-400 mt-1 font-mono">
                  ✓ {queuedImages.length} photo{queuedImages.length > 1 ? "s" : ""} ready to publish
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {queuedImages.length > 0 ? (
              <button
                type="button"
                onClick={() => setQueuedImages([])}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                Clear selected ({queuedImages.length})
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={submitting || compressing}
              className="px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {submitting && <RefreshCw className="size-3.5 animate-spin" />}
              <span>
                {submitting
                  ? "Publishing..."
                  : `Publish ${queuedImages.length || ""} Photo${queuedImages.length === 1 ? "" : "s"}`}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Event Filter Pills */}
      {availableEventNames.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterEvent("ALL")}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-mono cursor-pointer border transition-colors ${
              filterEvent === "ALL"
                ? "bg-cyan-500 text-slate-950 border-cyan-500 font-bold"
                : "bg-slate-900/70 text-slate-300 border-white/10 hover:border-white/25"
            }`}
          >
            All Events ({items.length})
          </button>
          {availableEventNames.map((name) => {
            const count = items.filter((i) => i.title.trim() === name).length;
            if (count === 0) return null;
            return (
              <button
                key={name}
                type="button"
                onClick={() => setFilterEvent(name)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-mono cursor-pointer border flex items-center gap-1.5 transition-colors ${
                  filterEvent === name
                    ? "bg-cyan-500 text-slate-950 border-cyan-500 font-bold"
                    : "bg-slate-900/70 text-slate-300 border-white/10 hover:border-white/25"
                }`}
              >
                <Calendar className="size-3" />
                <span>{name}</span>
                <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Admin Gallery Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {loading ? (
          <div className="col-span-full p-8 text-center text-slate-400 text-xs font-mono">
            Loading gallery...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="col-span-full p-8 text-center text-slate-400 text-xs font-mono rounded-2xl border border-white/10 bg-slate-950/60">
            No photos found for this event. Upload your first photo above!
          </div>
        ) : (
          filteredItems.map((item) => {
            const src = imageMap[item.id];
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-slate-950/80 overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[4/3] bg-slate-900 border-b border-white/10 flex items-center justify-center overflow-hidden">
                  {src ? (
                    <img
                      src={src}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full animate-pulse bg-slate-800/60 flex items-center justify-center">
                      <Camera className="size-5 text-slate-600" />
                    </div>
                  )}
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono text-cyan-400 block">{item.category}</span>
                    <h4 className="text-xs font-bold text-white truncate">{item.title}</h4>
                  </div>
                  {canManagePhotos && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 cursor-pointer shrink-0"
                      title="Delete photo"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
