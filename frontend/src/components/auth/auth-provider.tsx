"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { FullUserProfile } from "@/types/auth";

interface AuthContextValue {
  user: User | null;
  profile: FullUserProfile | null;
  loading: boolean;
  supabaseReady: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  supabaseReady: false,
  refreshProfile: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<FullUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const supabaseReady = isSupabaseConfigured();

  const fetchProfile = useCallback(async (authUser: User | null) => {
    if (!authUser) {
      setProfile(null);
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    const { data: baseProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("auth_user_id", authUser.id)
      .single();

    if (!baseProfile) {
      setProfile(null);
      return;
    }

    if (baseProfile.role === "CLIENT") {
      const { data: clientData } = await supabase
        .from("client_profiles")
        .select("*")
        .eq("profile_id", baseProfile.id)
        .single();
      setProfile({ ...baseProfile, client_profile: clientData || null });
    } else {
      const { data: freelancerData } = await supabase
        .from("freelancer_profiles")
        .select("*")
        .eq("profile_id", baseProfile.id)
        .single();
      setProfile({
        ...baseProfile,
        freelancer_profile: freelancerData || null,
      });
    }
  }, []);

  useEffect(() => {
    if (!supabaseReady) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      fetchProfile(data.user ?? null).finally(() => setLoading(false));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      fetchProfile(currentUser);
    });

    return () => subscription.unsubscribe();
  }, [supabaseReady, fetchProfile]);

  const refreshProfile = useCallback(async () => {
    await fetchProfile(user);
  }, [user, fetchProfile]);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        supabaseReady,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
