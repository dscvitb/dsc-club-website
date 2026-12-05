import { useEffect, useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { isIntroDone } from "@/hooks/useIntro";

const ROUTE_LABELS: Record<string, string> = {
  "/": "DSC",
  "/events": "EVENTS",
  "/about": "ABOUT",
  "/members": "MEMBERS",
  "/gallery": "GALLERY",
  "/hiring": "HIRING",
  "/join": "JOIN",
  "/register": "REGISTER",
  "/profile": "PROFILE",
};

const ROW_COUNT = 7;
const HOLD_MS = 950; // ~0.32s entrance + ~0.42s staggered text reveal + hold, followed by ~0.38s exit (~1.33s total)
const CURTAIN_EASE = [0.76, 0, 0.24, 1] as const;
const TEXT_EASE = [0.22, 1, 0.36, 1] as const;

function resolvePageLabel(pathname: string): string {
  const normalized = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  if (ROUTE_LABELS[normalized]) {
    return ROUTE_LABELS[normalized];
  }
  const firstSegment = normalized.split("/").filter(Boolean)[0] ?? "DSC";
  const mapped = ROUTE_LABELS[`/${firstSegment}`];
  if (mapped) return mapped;
  return firstSegment.replace(/[^a-zA-Z0-9]+/g, " ").trim().toUpperCase() || "DSC";
}

/**
 * Cinematic full-screen repeated-text navigation transition loader.
 * Phases: Entrance -> Staggered Typography Reveal -> Hold -> Smooth Exit (~1.33s total).
 * Triggers only on public route pathname changes (including browser back/forward),
 * never on same-page hash/query updates, modals, form submissions, or /admin routes.
 */
export function NavigationLoader() {
  const router = useRouter();
  const [label, setLabel] = useState<string>("DSC");
  const [visible, setVisible] = useState(false);
  const [cycle, setCycle] = useState(0);
  const timerRef = useRef<number | null>(null);
  const navIdRef = useRef(0);

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const unsubscribe = router.subscribe("onBeforeNavigate", (event) => {
      if (!event.pathChanged) return;
      const toPath = event.toLocation.pathname;
      const fromPath = event.fromLocation?.pathname;
      if (!toPath || toPath === fromPath) return;
      if (toPath.startsWith("/admin")) return;
      if (!isIntroDone()) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      navIdRef.current += 1;
      const currentNavId = navIdRef.current;

      clearTimer();
      setLabel(resolvePageLabel(toPath));
      setCycle((c) => c + 1);
      setVisible(true);

      timerRef.current = window.setTimeout(() => {
        if (navIdRef.current === currentNavId) {
          setVisible(false);
        }
      }, HOLD_MS);
    });

    return () => {
      unsubscribe();
      clearTimer();
    };
  }, [router]);

  const repeatedRow = `${label}   ${label}   ${label}   ${label}   ${label}`;
  const centerIdx = Math.floor(ROW_COUNT / 2);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="dsc-nav-transition"
          role="status"
          aria-live="polite"
          aria-label={`Navigating to ${label}`}
          className="fixed inset-0 z-[75] pointer-events-none select-none overflow-hidden bg-[#050b18] text-white flex flex-col justify-center"
          initial={{ y: "100%" }}
          animate={{ y: "0%", transition: { duration: 0.34, ease: CURTAIN_EASE } }}
          exit={{ y: "-100%", transition: { duration: 0.38, ease: CURTAIN_EASE } }}
        >
          <div
            key={cycle}
            aria-hidden="true"
            className="flex flex-col justify-center overflow-hidden -mx-8"
          >
            {Array.from({ length: ROW_COUNT }).map((_, index) => {
              const isCenter = index === centerIdx;
              const isNearCenter = Math.abs(index - centerIdx) === 1;
              const distance = Math.abs(index - centerIdx);
              const direction = index % 2 === 0 ? -1 : 1;

              return (
                <div key={index} className="overflow-hidden">
                  <motion.div
                    className={`font-display uppercase tracking-[0.03em] leading-[0.88] whitespace-nowrap text-center ${
                      isCenter
                        ? "text-white"
                        : isNearCenter
                          ? "text-[#2563eb]"
                          : "text-white/15"
                    }`}
                    style={{ fontSize: "clamp(2.5rem, 13.5vh, 9rem)" }}
                    initial={{ y: "95%", x: `${direction * 2.5}%`, opacity: 0 }}
                    animate={{ y: "0%", x: `${direction * -2.5}%`, opacity: 1 }}
                    transition={{
                      y: { duration: 0.44, ease: TEXT_EASE, delay: 0.12 + distance * 0.05 },
                      opacity: { duration: 0.32, ease: "easeOut", delay: 0.12 + distance * 0.05 },
                      x: { duration: 0.9, ease: TEXT_EASE, delay: 0.1 },
                    }}
                  >
                    {repeatedRow}
                  </motion.div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
