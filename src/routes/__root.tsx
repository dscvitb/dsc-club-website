import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import Lenis from "lenis";
import { MotionConfig } from "motion/react";
import { IntroLoader } from "@/components/site/IntroLoader";
import { NavigationLoader } from "@/components/site/NavigationLoader";
import { ScrollProgress } from "@/components/site/scroll";
import { isIntroDone } from "@/hooks/useIntro";

import { NotFoundPage } from "@/components/pages/NotFoundPage";
import TopAnnouncementBanner from "@/components/site/TopAnnouncementBanner";

function NotFoundComponent() {
  return <NotFoundPage />;
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "DSC Club VITB — Data Science Club of VIT Bhopal" },
      { name: "description", content: "The Official Data Science Club of VIT Bhopal." },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/DSClogo.png" },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    // Respect reduced-motion: keep native scrolling (and native anchor jumps) instead of Lenis.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    // The intro loader mounts before this effect runs; keep the page still until it lifts.
    if (!isIntroDone()) lenis.stop();

    let animationFrameId: number;
    const raf = (time: number) => {
      lenis.raf(time);
      animationFrameId = requestAnimationFrame(raf);
    };

    animationFrameId = requestAnimationFrame(raf);

    const handleAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (href && (href.startsWith("#") || href.startsWith("/#"))) {
        const hash = href.includes("#") ? "#" + href.split("#")[1] : "";
        if (hash && hash !== "#") {
          const element = document.querySelector(hash);
          if (element) {
            e.preventDefault();
            lenis.scrollTo(element as HTMLElement, { offset: -70, duration: 1.2 });
          }
        }
      }
    };

    document.addEventListener("click", handleAnchorClick);

    return () => {
      document.removeEventListener("click", handleAnchorClick);
      lenis.destroy();
      cancelAnimationFrame(animationFrameId);
      delete (window as unknown as { __lenis?: Lenis }).__lenis;
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TopAnnouncementBanner />
      {/* Each route renders its own <main>; a wrapper <main> here would nest landmarks. */}
      <div className="relative min-h-screen bg-white">
        {/* Motion respects the OS reduced-motion setting: transforms are skipped, fades remain. */}
        <MotionConfig reducedMotion="user">
          <IntroLoader />
          <NavigationLoader />
          <ScrollProgress />
          <Outlet />
        </MotionConfig>
      </div>
    </QueryClientProvider>
  );
}
