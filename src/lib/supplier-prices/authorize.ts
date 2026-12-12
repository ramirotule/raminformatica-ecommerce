import { createHash, timingSafeEqual } from "node:crypto";
import { isRamAdmin } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";

export type SupplierAuth =
  | { ok: true; via: "bearer" | "session" }
  | { ok: false; status: number; message: string };

function bearerMatches(header: string, secret: string): boolean {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  const token = match?.[1];
  if (!token) return false;
  const a = createHash("sha256").update(token).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

/** Admin de sesión o Bearer igual a SUPPLIER_INGEST_SECRET. */
export async function authorizeSupplierRequest(
  request: Request,
): Promise<SupplierAuth> {
  const secret = process.env.SUPPLIER_INGEST_SECRET?.trim();
  const header = request.headers.get("authorization");
  if (secret && header && bearerMatches(header, secret)) {
    return { ok: true, via: "bearer" };
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (data.user && isRamAdmin(data.user.app_metadata)) {
      return { ok: true, via: "session" };
    }
  } catch {
    return {
      ok: false,
      status: 503,
      message: "Supabase no está configurado en el servidor.",
    };
  }

  return { ok: false, status: 401, message: "No autorizado" };
}
