/**
 * DSC VIT Bhopal — Authentication Context & Provider
 *
 * Supports Supabase Auth + PostgreSQL RBAC (primary when VITE_SUPABASE_URL is set)
 * with Firebase Auth fallback when only Firebase is configured.
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import type { User as FirebaseUser } from "firebase/auth";
import type { RoleType, LeadDomain } from "@/types/models";
import {
  signInWithGoogle as authSignInWithGoogle,
  signOutUser,
  refreshCurrentUserClaims,
  onAuthClaimsStateChanged,
  type DecodedUserClaims,
} from "@/lib/firebase/auth";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  fetchSupabaseUserRoleByEmail,
} from "@/lib/supabase";

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName?: string | null;
}

export interface AuthContextValue {
  user: (FirebaseUser | AuthUserSummary) | null;
  role: RoleType;
  leadDomain: LeadDomain;
  teamId: string | null;
  title: string;
  isConfigured: boolean;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshClaims: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<(FirebaseUser | AuthUserSummary) | null>(null);
  const [claims, setClaims] = useState<DecodedUserClaims & { teamId: string | null }>({
    role: "member",
    leadDomain: "None",
    teamId: null,
    title: "Guest",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supabaseEnabled = useMemo(() => isSupabaseConfigured(), []);
  const firebaseEnabled = useMemo(() => isFirebaseConfigured(), []);
  const isConfigured = supabaseEnabled || firebaseEnabled;

  const loadSupabaseRole = useCallback(async (email: string | null | undefined) => {
    if (!email) {
      setClaims({ role: "member", leadDomain: "None", teamId: null, title: "Guest" });
      return;
    }
    const cacheKey = `dsc_rbac:${email.trim().toLowerCase()}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as DecodedUserClaims & { teamId: string | null };
        setClaims(parsed);
      }
    } catch {
      // Ignore storage errors
    }

    const record = await fetchSupabaseUserRoleByEmail(email);
    const resolved: DecodedUserClaims & { teamId: string | null } = record
      ? {
          role: record.role,
          leadDomain: record.leadDomain || "None",
          teamId: record.teamId || null,
          title: record.title || record.role,
        }
      : { role: "member", leadDomain: "None", teamId: null, title: "Club Member" };

    setClaims(resolved);
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify(resolved));
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }

    if (supabaseEnabled) {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setLoading(false);
        return;
      }

      let mounted = true;
      let lastLoadedEmail = "";

      const syncSession = async (sessionUser: { id: string; email?: string | undefined; user_metadata?: Record<string, unknown> } | null | undefined) => {
        if (!mounted) return;
        if (sessionUser) {
          setUser({
            uid: sessionUser.id,
            email: sessionUser.email ?? null,
            displayName: (sessionUser.user_metadata?.["full_name"] as string) || sessionUser.email || null,
          });
          const emailKey = (sessionUser.email || "").toLowerCase();
          if (emailKey && emailKey !== lastLoadedEmail) {
            lastLoadedEmail = emailKey;
            await Promise.race([
              loadSupabaseRole(sessionUser.email),
              new Promise<void>((resolve) => setTimeout(resolve, 12000)),
            ]);
          }
        } else {
          lastLoadedEmail = "";
          setUser(null);
          setClaims({ role: "member", leadDomain: "None", teamId: null, title: "Guest" });
        }
        if (mounted) setLoading(false);
      };

      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        void syncSession(session?.user);
      });

      supabase.auth.getSession().then(({ data }) => {
        void syncSession(data.session?.user);
      });

      return () => {
        mounted = false;
        listener.subscription.unsubscribe();
      };
    }

    const unsubscribe = onAuthClaimsStateChanged((currentUser, decodedClaims) => {
      setUser(currentUser);
      setClaims({ ...decodedClaims, teamId: null });
      setLoading(false);
    });

    return () => unsubscribe();
  }, [isConfigured, supabaseEnabled, loadSupabaseRole]);

  const handleSignInWithGoogle = useCallback(async () => {
    setError(null);
    try {
      if (supabaseEnabled) {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error("Supabase is not configured.");
        const targetPath =
          window.location.pathname.startsWith("/register") || window.location.pathname === "/profile"
            ? `${window.location.pathname}${window.location.search}`
            : "/admin";
        const { error: oauthErr } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${window.location.origin}${targetPath}`,
          },
        });
        if (oauthErr) throw new Error(oauthErr.message);
        return;
      }

      const { user: signedInUser, claims: newClaims } = await authSignInWithGoogle();
      setUser(signedInUser);
      setClaims({ ...newClaims, teamId: null });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to sign in with Google.";
      setError(msg);
      throw err;
    }
  }, [supabaseEnabled]);

  const handleSignOut = useCallback(async () => {
    setError(null);
    try {
      if (supabaseEnabled) {
        const supabase = getSupabaseClient();
        await supabase?.auth.signOut();
      } else {
        await signOutUser();
      }
      setUser(null);
      setClaims({
        role: "member",
        leadDomain: "None",
        teamId: null,
        title: "Guest",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to sign out.";
      setError(msg);
      throw err;
    }
  }, [supabaseEnabled]);

  const handleRefreshClaims = useCallback(async () => {
    if (!user) return;
    try {
      if (supabaseEnabled) {
        await loadSupabaseRole(user.email);
        return;
      }
      const freshClaims = await refreshCurrentUserClaims(user as FirebaseUser);
      setClaims({ ...freshClaims, teamId: null });
    } catch (err) {
      console.error("[DSC AuthContext] Error refreshing claims:", err);
    }
  }, [user, supabaseEnabled, loadSupabaseRole]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: claims.role,
      leadDomain: claims.leadDomain,
      teamId: claims.teamId,
      title: claims.title,
      isConfigured,
      loading,
      error,
      signInWithGoogle: handleSignInWithGoogle,
      signOut: handleSignOut,
      refreshClaims: handleRefreshClaims,
    }),
    [user, claims, isConfigured, loading, error, handleSignInWithGoogle, handleSignOut, handleRefreshClaims]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
