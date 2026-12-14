"use client";

import { create } from "zustand";
import type { User } from "@supabase/supabase-js";
import { mapAuthUser, type AuthUser } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabase/env";

type AuthState = {
  user: AuthUser | null;
  loading: boolean;
  hydrated: boolean;
  init: () => Promise<void>;
  login: (
    email: string,
    password: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  register: (
    name: string,
    email: string,
    password: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  loginWithGoogle: (returnTo?: string) => Promise<void>;
  /** Login con el ID token que devuelve Google Identity Services (sin redirigir a Supabase). */
  loginWithGoogleIdToken: (
    idToken: string,
    nonce: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  logout: () => Promise<void>;
  /** Called by bootstrap / admin after session changes */
  setUserFromSession: (user: User | null) => void;
};

let authListenerBound = false;
type SessionListener = (user: User | null) => void;
const sessionListeners = new Set<SessionListener>();

export function onAuthSessionChange(listener: SessionListener) {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

function notifySession(user: User | null) {
  useAuthStore.setState({
    user: mapAuthUser(user),
    hydrated: true,
  });
  sessionListeners.forEach((fn) => fn(user));
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  hydrated: false,
  setUserFromSession: (user) => {
    notifySession(user);
  },
  init: async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    notifySession(data.user);

    if (!authListenerBound) {
      authListenerBound = true;
      supabase.auth.onAuthStateChange((_event, session) => {
        notifySession(session?.user ?? null);
      });
    }
  },
  login: async (email, password) => {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) return { ok: false, error: error.message };
    notifySession(data.user);
    return { ok: true };
  },
  register: async (name, email, password) => {
    const trimmedName = name.trim();
    const normalized = email.trim().toLowerCase();
    if (trimmedName.length < 2) {
      return { ok: false, error: "Ingresá tu nombre completo." };
    }
    if (!normalized.includes("@")) {
      return { ok: false, error: "Ingresá un email válido." };
    }
    if (password.length < 6) {
      return {
        ok: false,
        error: "La contraseña debe tener al menos 6 caracteres.",
      };
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: normalized,
      password,
      options: { data: { name: trimmedName } },
    });
    if (error) return { ok: false, error: error.message };
    if (!data.session) {
      return {
        ok: false,
        error:
          "Revisá tu email para confirmar la cuenta, o intentá iniciar sesión.",
      };
    }
    notifySession(data.user);
    return { ok: true };
  },
  loginWithGoogle: async (returnTo) => {
    if (!(await isGoogleAuthEnabled())) {
      throw new Error(GOOGLE_DISABLED);
    }
    const supabase = createClient();
    const next =
      returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")
        ? returnTo
        : "/cuenta";
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/cuenta?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      if (/provider is not enabled|unsupported provider/i.test(error.message)) {
        throw new Error(GOOGLE_DISABLED);
      }
      throw error;
    }
  },
  loginWithGoogleIdToken: async (idToken, nonce) => {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: idToken,
      nonce,
    });
    if (error) return { ok: false, error: error.message };
    notifySession(data.user);
    return { ok: true };
  },
  logout: async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    notifySession(null);
  },
}));

const GOOGLE_DISABLED =
  "El ingreso con Google no está habilitado. Entrá con email y contraseña. Para activar Google: Supabase → Authentication → Providers → Google.";

/** El authorize de GoTrue devuelve JSON crudo si el proveedor está apagado. */
export async function isGoogleAuthEnabled() {
  try {
    const response = await fetch(`${getSupabaseUrl().replace(/\/$/, "")}/auth/v1/settings`, {
      headers: { apikey: getSupabaseAnonKey() },
    });
    if (!response.ok) return true;
    const body = (await response.json()) as { external?: { google?: boolean } };
    return body.external?.google === true;
  } catch {
    return true;
  }
}

export type { AuthUser };
