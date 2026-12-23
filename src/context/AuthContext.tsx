import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type { Session, User } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

import { supabase } from "../lib/supabase";

// PBA authentication configuration

export const MIN_PASSWORD_LENGTH = 10;

export type AccountPreference =
  | "manager_coach"
  | "player_parent_guardian"
  | "supporter_fan";

export type UserProfile = {
  preferred_account_type: AccountPreference | null;
  id: string;
  first_name: string;
  last_name: string;
  created_at: string;
  updated_at: string;
};

type RegisterInput = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
};

type AuthContextValue = {
  session: Session | null;
  isPasswordRecovery: boolean;
  user: User | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isProfileLoading: boolean;
  profileError: string | null;
  authError: string | null;
  register: (
    input: RegisterInput,
  ) => Promise<{ requiresEmailConfirmation: boolean }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  refreshProfile: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileVersion, setProfileVersion] = useState(0);

  const user = session?.user ?? null;
  const userId = user?.id ?? null;

  // Restore and monitor authentication sessions.

  useEffect(() => {
    let mounted = true;
    let authEventReceived = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;

      authEventReceived = true;
      if (_event === "PASSWORD_RECOVERY" && nextSession) {
          setIsPasswordRecovery(true);
        }

        if (_event === "SIGNED_OUT" || !nextSession) {
          setIsPasswordRecovery(false);
        }

        setSession(nextSession);
      setAuthError(null);
      setIsLoading(false);
    });

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted || authEventReceived) return;

        if (error) {
          setAuthError(error.message);
          setSession(null);
        } else {
          setSession(data.session);
        }

        setIsLoading(false);
      })
      .catch(() => {
        if (!mounted || authEventReceived) return;

        setAuthError("Unable to restore your session.");
        setIsLoading(false);
      });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Refresh mobile sessions while the app is active.

  useEffect(() => {
    if (Platform.OS === "web") return;

    const updateRefresh = (state: string | null | undefined) => {
      if (state === "active") {
        void supabase.auth.startAutoRefresh();
      } else {
        void supabase.auth.stopAutoRefresh();
      }
    };

    updateRefresh(AppState.currentState);

    const subscription = AppState.addEventListener("change", updateRefresh);

    return () => {
      subscription.remove();
      void supabase.auth.stopAutoRefresh();
    };
  }, []);

  // Retrieve the authenticated user's own profile.

  useEffect(() => {
    let mounted = true;

    setProfile(null);
    setProfileError(null);

    if (!userId) {
      setIsProfileLoading(false);
      return;
    }

    setIsProfileLoading(true);

    async function loadProfile() {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, created_at, updated_at, preferred_account_type")
          .eq("id", userId)
          .single();

        if (!mounted) return;

        if (error) {
          setProfileError(error.message);
        } else {
          setProfile(data as UserProfile);
        }
      } catch {
        if (mounted) {
          setProfileError("Unable to load your profile.");
        }
      } finally {
        if (mounted) {
          setIsProfileLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      mounted = false;
    };
  }, [userId, profileVersion]);

  // Register a new PBA account.

  async function register(input: RegisterInput) {
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const email = input.email.trim().toLowerCase();

    if (
      !firstName ||
      !lastName ||
      firstName.length > 100 ||
      lastName.length > 100
    ) {
      throw new Error("Please enter valid first and last names.");
    }

    if (!email) {
      throw new Error("Please enter your email address.");
    }

    if (input.password.length < MIN_PASSWORD_LENGTH) {
      throw new Error("Your password must contain at least 10 characters.");
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
        },
      },
    });

    if (error) throw error;

    return {
      requiresEmailConfirmation: !data.session,
    };
  }

  // Sign in using an existing account.

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) throw error;
  }

  // Sign out of the current device.

  async function signOut() {
    setIsPasswordRecovery(false);
    const { error } = await supabase.auth.signOut({
      scope: "local",
    });

    if (error) throw error;

    setSession(null);
    setProfile(null);
  }

  // Resend an account confirmation email.

  async function resendVerification(email: string) {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
    });

    if (error) throw error;
  }

  function refreshProfile() {
    setProfileVersion((current) => current + 1);
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        isPasswordRecovery,
        user,
        profile: profile?.id === userId ? profile : null,
        isLoading,
        isProfileLoading,
        profileError,
        authError,
        register,
        signIn,
        signOut,
        resendVerification,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
