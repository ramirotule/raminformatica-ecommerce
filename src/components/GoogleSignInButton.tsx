"use client";

import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "@/store/auth-store";

/**
 * Botón "Continuar con Google" usando Google Identity Services.
 *
 * El login se hace en un popup de Google sobre nuestro propio dominio y luego
 * se intercambia el ID token con Supabase (signInWithIdToken). Así Google
 * muestra el nombre / dominio de RAM Informática y no el de Supabase.
 *
 * Si no está configurado NEXT_PUBLIC_GOOGLE_CLIENT_ID, cae al flujo OAuth
 * clásico de Supabase (redirect) mediante `fallback`.
 */

const GSI_SRC = "https://accounts.google.com/gsi/client";
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

type CredentialResponse = { credential: string };

type GoogleIdApi = {
  initialize: (config: {
    client_id: string;
    callback: (response: CredentialResponse) => void;
    nonce?: string;
    ux_mode?: "popup" | "redirect";
    auto_select?: boolean;
    use_fedcm_for_button?: boolean;
    itp_support?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
      locale?: string;
    },
  ) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

let gsiPromise: Promise<GoogleIdApi> | null = null;

function loadGsi(): Promise<GoogleIdApi> {
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google?.accounts?.id) resolve(window.google.accounts.id);
        else reject(new Error("Google Identity Services no disponible."));
      };
      script.onerror = () => {
        gsiPromise = null;
        reject(new Error("No se pudo cargar el login de Google."));
      };
      document.head.appendChild(script);
    });
  }
  return gsiPromise;
}

async function createNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = btoa(String.fromCharCode(...bytes));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(raw),
  );
  const hashed = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { raw, hashed };
}

type Props = {
  onSuccess: () => void;
  onError: (message: string) => void;
  /** Botón alternativo (flujo OAuth con redirect) si GIS no está configurado. */
  fallback: React.ReactNode;
  disabled?: boolean;
};

export function GoogleSignInButton({
  onSuccess,
  onError,
  fallback,
  disabled,
}: Props) {
  const loginWithGoogleIdToken = useAuthStore((s) => s.loginWithGoogleIdToken);
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Callbacks en refs para no re-renderizar el botón de Google en cada render.
  const handlersRef = useRef({ onSuccess, onError, loginWithGoogleIdToken });
  useEffect(() => {
    handlersRef.current = { onSuccess, onError, loginWithGoogleIdToken };
  });

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;

    (async () => {
      try {
        const [gsi, nonce] = await Promise.all([loadGsi(), createNonce()]);
        const el = containerRef.current;
        if (cancelled || !el) return;

        gsi.initialize({
          client_id: CLIENT_ID,
          nonce: nonce.hashed,
          ux_mode: "popup",
          auto_select: false,
          use_fedcm_for_button: true,
          itp_support: true,
          callback: async ({ credential }) => {
            const h = handlersRef.current;
            setBusy(true);
            const result = await h.loginWithGoogleIdToken(
              credential,
              nonce.raw,
            );
            setBusy(false);
            if (result.ok) h.onSuccess();
            else h.onError(result.error);
          },
        });

        const width = Math.min(400, Math.max(200, el.offsetWidth || 320));
        el.innerHTML = "";
        gsi.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          width,
          locale: "es-419",
        });
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!CLIENT_ID || failed) return <>{fallback}</>;

  return (
    <div
      className={`flex min-h-[44px] w-full justify-center ${
        disabled || busy ? "pointer-events-none opacity-60" : ""
      }`}
      aria-busy={busy}
    >
      <div ref={containerRef} className="w-full max-w-[400px] [&>div]:mx-auto" />
    </div>
  );
}
