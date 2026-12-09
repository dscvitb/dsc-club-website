import React, { useState, useEffect } from "react";
import { getSystemSettings, SETTINGS_CHANGED_EVENT } from "@/lib/firebase/settings";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { cachedQuery } from "@/lib/supabase/cache";

export const TopAnnouncementBanner: React.FC = () => {
  const [headline, setHeadline] = useState<string>("");
  const [enabled, setEnabled] = useState<boolean>(false);
  const [dismissed, setDismissed] = useState<boolean>(false);

  // Announcement settings live in Supabase system_settings (or Firestore fallback).
  const syncBanner = async () => {
    try {
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseClient();
        if (supabase) {
          const row = await cachedQuery(
            "settings:global",
            async () => {
              const { data } = await supabase
                .from("system_settings")
                .select("announcement_text, announcement_active")
                .eq("id", "global")
                .maybeSingle();
              return data as { announcement_text?: string | null; announcement_active?: boolean } | null;
            },
            120_000
          );
          setHeadline(row?.announcement_text || "");
          setEnabled(Boolean(row?.announcement_active && row?.announcement_text));
          return;
        }
      }
      const settings = await getSystemSettings();
      setHeadline(settings.announcementHeadline || "");
      setEnabled(Boolean(settings.showAnnouncement && settings.announcementHeadline));
    } catch {
      setEnabled(false);
    }
  };

  useEffect(() => {
    syncBanner();

    const handleSettingsChange = () => {
      syncBanner();
    };

    window.addEventListener(SETTINGS_CHANGED_EVENT, handleSettingsChange);
    return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, handleSettingsChange);
  }, []);

  if (!enabled || !headline || dismissed) {
    return null;
  }

  return (
    <div
      style={{
        // Scrolls away with the page; the sticky navbar (also top: 0) stays visible instead of
        // being covered by a second sticky bar.
        position: "relative",
        left: 0,
        width: "100%",
        // Above the sticky navbar (z-50) but below modal overlays (z-[60]); 9999 covered modal headers.
        zIndex: 55,
        background: "#0052cc",
        borderBottom: "1px solid #004099",
        boxShadow: "0 2px 10px rgba(0, 82, 204, 0.15)",
        color: "#ffffff",
        fontSize: "13px",
        fontWeight: 600,
        padding: "10px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "12px",
        textAlign: "center",
      }}
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          color: "#ffffff",
          letterSpacing: "0.02em",
        }}
      >
        <span style={{ animation: "pulse 2s infinite" }}>⚡</span>
        {headline}
      </span>

      <button
        type="button"
        onClick={() => setDismissed(true)}
        style={{
          background: "none",
          border: "none",
          color: "rgba(255, 255, 255, 0.8)",
          fontSize: "16px",
          fontWeight: "bold",
          cursor: "pointer",
          padding: "0 6px",
          lineHeight: 1,
          transition: "color 0.2s ease",
        }}
        title="Dismiss announcement"
        onMouseEnter={(e) => (e.currentTarget.style.color = "#ffffff")}
        onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255, 255, 255, 0.8)")}
      >
        ×
      </button>
    </div>
  );
};

export default TopAnnouncementBanner;
