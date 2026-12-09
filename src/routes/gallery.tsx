import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  isSupabaseConfigured,
  fetchSupabaseGalleryMetadata,
  fetchSupabaseGalleryImagesByIds,
} from "@/lib/supabase";
import type { GalleryItemRecord } from "@/types/models";
import { Navbar } from "@/components/sections/Navbar";
import { FooterSection } from "@/components/sections/FooterSection";
import { X, ZoomIn, Camera, RefreshCw, ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { SectionLabel } from "@/components/site/Editorial";
import { ScrollAway } from "@/components/site/scroll";
import { ModalPortal } from "@/components/ui/modal-portal";
import { useDialogBehavior } from "@/hooks/useDialogBehavior";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Gallery — DSC Club VITB" },
      {
        name: "description",
        content:
          "Photos from DSC Club VITB hackathons, tech talks, workshops and team sessions at VIT Bhopal.",
      },
      { property: "og:title", content: "Gallery — DSC Club VITB" },
      { property: "og:description", content: "Moments from DataHacks, bootcamps and tech talks." },
    ],
  }),
  component: Gallery,
});

const BATCH_SIZE = 4;

function Gallery() {
  const [items, setItems] = useState<GalleryItemRecord[]>([]);
  const [imageMap, setImageMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured());
  const [selectedEvent, setSelectedEvent] = useState<string>("");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const loadedIdsRef = useRef<Set<string>>(new Set());
  const touchStartXRef = useRef<number | null>(null);
  const lightboxRef = useRef<HTMLDivElement>(null);

  // Load lightweight metadata first (~4 KB instead of 12+ MB)
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    let mounted = true;
    fetchSupabaseGalleryMetadata(true)
      .then((meta) => {
        if (!mounted) return;
        setItems(meta);
        if (meta.length > 0 && meta[0]) {
          setSelectedEvent(meta[0].title);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Group unique events in order of appearance
  const eventGroups = useMemo(() => {
    const map = new Map<string, { name: string; category: string; count: number }>();
    for (const item of items) {
      const key = item.title.trim() || "Club Event";
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { name: key, category: item.category, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [items]);

  const filteredItems = useMemo(() => {
    if (!selectedEvent || selectedEvent === "ALL") return items;
    return items.filter((item) => item.title.trim() === selectedEvent);
  }, [items, selectedEvent]);

  // Progressively load images for the currently selected event in small batches
  useEffect(() => {
    if (filteredItems.length === 0) return;
    let cancelled = false;

    const missingIds = filteredItems
      .map((item) => item.id)
      .filter((id) => !loadedIdsRef.current.has(id));

    if (missingIds.length === 0) return;

    (async () => {
      for (let i = 0; i < missingIds.length; i += BATCH_SIZE) {
        if (cancelled) break;
        const batch = missingIds.slice(i, i + BATCH_SIZE);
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

  const lightboxItem = activeIndex !== null ? filteredItems[activeIndex] : undefined;
  const lightboxImg = lightboxItem ? imageMap[lightboxItem.id] : undefined;

  useDialogBehavior(Boolean(lightboxItem), lightboxRef, {
    onClose: () => setActiveIndex(null),
  });

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : Math.min(filteredItems.length - 1, prev + 1)
        );
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((prev) => (prev === null ? null : Math.max(0, prev - 1)));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, filteredItems.length]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev === null || prev <= 0 ? prev : prev - 1));
  };
  const goNext = () => {
    setActiveIndex((prev) =>
      prev === null || prev >= filteredItems.length - 1 ? prev : prev + 1
    );
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      <Navbar />

      <main className="relative">
        {/* Header Section */}
        <header className="pt-16 sm:pt-24 pb-6 sm:pb-8 px-4 sm:px-8 max-w-7xl mx-auto">
          <div className="pb-6 sm:pb-8 border-b-2 border-slate-900 flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
            <ScrollAway>
              <SectionLabel num="05">MEDIA ARCHIVE &amp; TELEMETRY</SectionLabel>
              <h1 className="mt-3 sm:mt-4 font-display text-[2.4rem] leading-[0.95] sm:text-6xl lg:text-7xl font-bold uppercase tracking-tighter text-slate-900">
                EVENT GALLERY
              </h1>
              <p className="text-xs sm:text-base text-slate-600 mt-3 sm:mt-4 max-w-xl leading-relaxed">
                Select an event below to browse high-resolution snapshots from our hackathons,
                workshops, and technical sessions.
              </p>
            </ScrollAway>

            <div className="self-start lg:self-auto flex items-center gap-2 text-xs font-mono text-slate-600 border border-slate-300 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full">
              <Camera className="size-3.5 text-wb-blue" aria-hidden="true" />
              <span>
                {filteredItems.length} PHOTO{filteredItems.length === 1 ? "" : "S"}
              </span>
            </div>
          </div>
        </header>

        {/* Event Selector Bar (Mobile horizontal scroll + Desktop wrap) */}
        {!loading && eventGroups.length > 0 && (
          <section aria-label="Select event" className="px-4 sm:px-8 max-w-7xl mx-auto mb-6 sm:mb-8">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 sm:flex-wrap no-scrollbar">
              {eventGroups.map((evt) => {
                const isActive = selectedEvent === evt.name;
                return (
                  <button
                    key={evt.name}
                    type="button"
                    onClick={() => {
                      setSelectedEvent(evt.name);
                      setActiveIndex(null);
                    }}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-mono uppercase tracking-wider transition-all duration-200 cursor-pointer border flex items-center gap-2 ${
                      isActive
                        ? "bg-[#0052cc] text-white border-[#0052cc] font-bold shadow-sm"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    <Calendar className="size-3.5 shrink-0" />
                    <span>{evt.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive ? "bg-white/20 text-white" : "bg-blue-50 text-[#0052cc]"
                      }`}
                    >
                      {evt.count}
                    </span>
                  </button>
                );
              })}

              {eventGroups.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEvent("ALL");
                    setActiveIndex(null);
                  }}
                  className={`shrink-0 px-4 py-2 rounded-full text-xs font-mono uppercase tracking-wider transition-all duration-200 cursor-pointer border ${
                    selectedEvent === "ALL"
                      ? "bg-slate-900 text-white border-slate-900 font-bold shadow-sm"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  All Events ({items.length})
                </button>
              )}
            </div>
          </section>
        )}

        {/* Gallery Grid */}
        {loading ? (
          <div className="px-4 sm:px-8 pb-20 max-w-7xl mx-auto">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500 mb-6">
              <RefreshCw className="size-4 animate-spin text-wb-blue" />
              <span>Loading event gallery...</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[4/3] rounded-2xl bg-slate-100 animate-pulse border border-slate-200/70"
                />
              ))}
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-4 sm:px-8 pb-20 max-w-7xl mx-auto">
            <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-12 sm:p-16 text-center">
              <Camera className="size-10 text-wb-blue mx-auto mb-3 opacity-70" />
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                No event photos uploaded yet
              </h2>
              <p className="text-xs font-mono text-slate-600 mt-2">
                Photos uploaded in Admin → Event Photos will appear here grouped by event.
              </p>
            </div>
          </div>
        ) : (
          <div className="px-4 sm:px-8 pb-20 max-w-7xl mx-auto">
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {filteredItems.map((item, idx) => {
                const src = imageMap[item.id];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Open photo ${idx + 1}: ${item.title}`}
                      className="group relative block w-full aspect-[4/3] text-left rounded-2xl overflow-hidden border border-slate-200/90 bg-slate-100 cursor-pointer hover:border-blue-500 hover:shadow-[0_12px_30px_rgba(0,82,204,0.12)] sm:hover:-translate-y-0.5 transition-all duration-300 ease-out focus:outline-none focus-visible:ring-4 focus-visible:ring-wb-blue"
                    >
                      {src ? (
                        <img
                          src={src}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-100 animate-pulse flex items-center justify-center">
                          <Camera className="size-6 text-slate-300" />
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300" />

                      <div className="absolute inset-x-2.5 sm:inset-x-3.5 bottom-2.5 sm:bottom-3.5 flex items-end justify-between gap-2 z-10 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300">
                        <div className="min-w-0">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-900/80 text-[9px] font-mono text-blue-300 uppercase tracking-wider backdrop-blur-xs mb-1">
                            {item.category}
                          </span>
                          <p className="text-xs sm:text-sm font-bold text-white truncate">
                            {item.title}
                          </p>
                        </div>

                        <div className="size-7 sm:size-8 rounded-full border border-white/30 bg-slate-900/70 flex items-center justify-center text-white shrink-0">
                          <ZoomIn className="size-3.5" />
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </main>

      <FooterSection />

      {/* Responsive Lightbox Modal with Prev/Next + Swipe */}
      {lightboxItem && (
        <ModalPortal>
          <div
            data-lenis-prevent
            className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md"
            onClick={() => setActiveIndex(null)}
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
              const diff = touchStartXRef.current - endX;
              if (diff > 50) goNext();
              else if (diff < -50) goPrev();
              touchStartXRef.current = null;
            }}
          >
            <div
              ref={lightboxRef}
              role="dialog"
              aria-modal="true"
              aria-label={lightboxItem.title}
              className="relative max-w-4xl w-full max-h-[90vh] overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl p-2 sm:p-3 flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close lightbox"
                className="absolute top-3.5 right-3.5 z-20 size-9 sm:size-10 rounded-full border border-slate-200 bg-white/95 text-slate-700 hover:text-slate-950 hover:bg-white transition-colors cursor-pointer shadow-sm flex items-center justify-center"
              >
                <X className="size-4 sm:size-5" />
              </button>

              <div className="relative flex-1 flex items-center justify-center bg-slate-950/5 rounded-xl sm:rounded-2xl overflow-hidden min-h-[240px]">
                {lightboxImg ? (
                  <img
                    src={lightboxImg}
                    alt={lightboxItem.title}
                    className="w-full h-auto max-h-[72vh] object-contain"
                  />
                ) : (
                  <div className="py-20 flex items-center gap-2 text-xs font-mono text-slate-500">
                    <RefreshCw className="size-4 animate-spin text-wb-blue" />
                    <span>Loading photo...</span>
                  </div>
                )}

                {activeIndex !== null && activeIndex > 0 && (
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous photo"
                    className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 size-9 sm:size-10 rounded-full bg-white/90 hover:bg-white text-slate-900 border border-slate-200 shadow-md flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                )}

                {activeIndex !== null && activeIndex < filteredItems.length - 1 && (
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next photo"
                    className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 size-9 sm:size-10 rounded-full bg-white/90 hover:bg-white text-slate-900 border border-slate-200 shadow-md flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                )}
              </div>

              <div className="px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2 font-mono text-xs text-slate-600">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-slate-900 font-bold truncate">{lightboxItem.title}</span>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-wb-blue font-semibold text-[10px] shrink-0">
                    {lightboxItem.category}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {(activeIndex ?? 0) + 1} / {filteredItems.length}
                </span>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
