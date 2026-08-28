// src/context/AuthContext.tsx
// Team 1 – Auth context
//
// Two modes, auto-detected:
//
// MODE A — SKIP_KC dev mode (backend running, SKIP_KC=true, no Keycloak):
//   login()     → GET /api/me with X-Dev-Email header (validates user exists in MongoDB)
//   verifyMFA() → same — just resolves immediately (no real MFA server-side)
//   logout()    → clears local state only
//   All subsequent API calls use X-Dev-Email header (no Bearer token needed)
//
// MODE B — Production (SKIP_KC=false, Keycloak running):
//   login()     → POST /api/auth/login → JWT tokens → GET /api/me with Bearer token
//   verifyMFA() → POST /api/auth/mfa/verify
//   logout()    → POST /api/auth/logout (revokes refresh token)
//
// MODE C — Backend completely offline (network error):
//   Falls back to hardcoded mock user so UI stays runnable standalone.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { CurrentUser } from "../types/auth.types";

// ── Config ─────────────────────────────────────────────────────────────────
const API_BASE = "http://127.0.0.1:5000";

// ── Storage keys ───────────────────────────────────────────────────────────
const KEY_USER      = "auth_user";
const KEY_DEV_EMAIL = "auth_dev_email";   // MODE A: store email for X-Dev-Email
const KEY_ACCESS    = "auth_access_token"; // MODE B: JWT access token
const KEY_REFRESH   = "auth_refresh_token";

// ── Backend response envelope ──────────────────────────────────────────────
interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

interface TokenData {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  mfa_required?: boolean;
}

// ── Context type ───────────────────────────────────────────────────────────
interface AuthContextValue {
  currentUser: CurrentUser | null;
  isAuthenticated: boolean;
  isValidating: boolean;   // true while the startup token check is in flight
  mfaPending: boolean;
  login: (email: string, password: string) => Promise<"ok" | "mfa_required" | "error">;
  verifyMFA: (otp: string) => Promise<boolean>;
  logout: () => void;
  /** Build headers for any API call — handles both MODE A and MODE B automatically */
  apiHeaders: () => Record<string, string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ── Mock fallback (MODE C — backend completely offline) ───────────────────
const MOCK_ADMIN: CurrentUser = {
  id: "mock-admin-001",
  firstName: "Alice",
  lastName:  "Admin",
  email:     "admin@acme.com",
  roleIds:   ["role-admin-001"],
  teamIds:   [],
  status:    "ACTIVE",
  authenticationProvider: "LOCAL",
  mfa:       { enabled: false },
  roles: [{
    name: "Administrator", code: "ADMIN",
    permissions: [
      { module: "users",   actions: ["CREATE","READ","UPDATE","DELETE"], dataScope: "ALL" },
      { module: "tickets", actions: ["CREATE","READ","UPDATE","DELETE"], dataScope: "ALL" },
      { module: "roles",   actions: ["CREATE","READ","UPDATE","DELETE"], dataScope: "ALL" },
      { module: "messages",actions: ["CREATE","READ","UPDATE","DELETE"], dataScope: "ALL" },
      { module: "queues",  actions: ["CREATE","READ","UPDATE","DELETE"], dataScope: "ALL" },
    ],
  }],
};

// ── Helpers ────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapUserDoc(doc: Record<string, any>): CurrentUser {
  return {
    id:        doc._id  ?? doc.id ?? "",
    firstName: doc.firstName ?? "",
    lastName:  doc.lastName  ?? "",
    email:     doc.email     ?? "",
    roleIds: (doc.roleIds ?? []).map((r: unknown) =>
      typeof r === "object" && r !== null && "_id" in r
        ? (r as { _id: string })._id : String(r)),
    teamIds: (doc.teamIds ?? []).map((t: unknown) =>
      typeof t === "object" && t !== null && "_id" in t
        ? (t as { _id: string })._id : String(t)),
    status:                 doc.status ?? "ACTIVE",
    authenticationProvider: doc.authenticationProvider ?? "LOCAL",
    mfa: { enabled: doc.mfa?.enabled ?? false },
    avatarUrl: doc.avatarUrl,
    roles: (doc.roleIds ?? [])
      .filter((r: unknown) => typeof r === "object" && r !== null && "code" in (r as object))
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((r: any) => ({
        name: r.name ?? "",
        code: r.code ?? "",
        permissions: (r.permissions ?? []).map((p: { module: string; actions: string[]; dataScope?: string }) => ({
          module:    p.module,
          actions:   p.actions,
          dataScope: p.dataScope ?? "ALL",
        })),
      })),
  };
}

function clearStorage(): void {
  sessionStorage.removeItem(KEY_USER);
  sessionStorage.removeItem(KEY_DEV_EMAIL);
  sessionStorage.removeItem(KEY_ACCESS);
  sessionStorage.removeItem(KEY_REFRESH);
}

function loadStoredUser(): CurrentUser | null {
  try {
    const raw = sessionStorage.getItem(KEY_USER);
    return raw ? (JSON.parse(raw) as CurrentUser) : null;
  } catch { return null; }
}

// ── Provider ───────────────────────────────────────────────────────────────
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser,   setCurrentUser]   = useState<CurrentUser | null>(loadStoredUser);
  const [mfaPending,    setMfaPending]    = useState(false);
  // isValidating: true while we re-verify the stored token on startup.
  // The app gate waits for this to finish before deciding login/shell.
  const [isValidating,  setIsValidating]  = useState<boolean>(() => {
    // Only need to validate if there's actually something stored.
    const hasToken    = !!sessionStorage.getItem(KEY_ACCESS);
    const hasDevEmail = !!sessionStorage.getItem(KEY_DEV_EMAIL);
    return !!(loadStoredUser() && (hasToken || hasDevEmail));
  });

  // mfaBuffer: holds email between login→MFA steps (memory only, never stored)
  const mfaBuffer = useRef<{ email: string; password: string } | null>(null);

  // ── apiHeaders ─────────────────────────────────────────────────────────
  // Returns the right headers for any fetch() call after login.
  // MODE A: { "X-Dev-Email": email }
  // MODE B: { "Authorization": "Bearer <token>" }
  const apiHeaders = useCallback((): Record<string, string> => {
    const devEmail = sessionStorage.getItem(KEY_DEV_EMAIL);
    if (devEmail) return { "X-Dev-Email": devEmail };
    const token = sessionStorage.getItem(KEY_ACCESS);
    if (token)    return { "Authorization": `Bearer ${token}` };
    return {};
  }, []);

  // ── Startup token validation ─────────────────────────────────────────────
  // On mount, if we have a stored user + token, verify it's still valid by
  // calling GET /api/me. If it fails (expired, revoked), clear the session.
  useEffect(() => {
    if (!isValidating) return;

    const headers = (() => {
      const devEmail = sessionStorage.getItem(KEY_DEV_EMAIL);
      if (devEmail) return { "X-Dev-Email": devEmail };
      const token = sessionStorage.getItem(KEY_ACCESS);
      if (token)   return { "Authorization": `Bearer ${token}` };
      return null;
    })();

    if (!headers) {
      // Nothing to validate — clear stale user record
      clearStorage();
      setCurrentUser(null);
      setIsValidating(false);
      return;
    }

    fetch(`${API_BASE}/api/me`, { headers })
      .then(async (res) => {
        if (res.ok) {
          const env = await res.json() as ApiEnvelope<Record<string, unknown>>;
          if (env.success && env.data) {
            setCurrentUser(mapUserDoc(env.data));
          } else {
            clearStorage(); setCurrentUser(null);
          }
        } else {
          // 401 / 403 — token expired or revoked
          clearStorage(); setCurrentUser(null);
        }
      })
      .catch(() => {
        // Network error — keep the cached user so the app still loads offline (MODE C)
      })
      .finally(() => setIsValidating(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── fetchMe ─────────────────────────────────────────────────────────────
  // Calls GET /api/me with the appropriate headers and stores the user.
  const fetchMe = useCallback(async (headers: Record<string, string>): Promise<CurrentUser | null> => {
    try {
      const res = await fetch(`${API_BASE}/api/me`, { headers });
      if (!res.ok) return null;
      const env = await res.json() as ApiEnvelope<Record<string, unknown>>;
      if (!env.success || !env.data) return null;
      const user = mapUserDoc(env.data);
      setCurrentUser(user);
      sessionStorage.setItem(KEY_USER, JSON.stringify(user));
      return user;
    } catch {
      return null;
    }
  }, []);

  // ── login ────────────────────────────────────────────────────────────────
  const login = useCallback(
    async (email: string, password: string): Promise<"ok" | "mfa_required" | "error"> => {
      const normalEmail = email.trim().toLowerCase();

      // ── MODE A: SKIP_KC direct path ────────────────────────────────────
      // Try GET /api/me with X-Dev-Email.
      // If backend returns 200 → SKIP_KC=true, use dev bypass.
      // If backend returns 401 → SKIP_KC=false, fall through to MODE B (KC).
      // If network error → backend offline, fall through to MODE C (mock).
      try {
        const probeRes = await fetch(`${API_BASE}/api/me`, {
          headers: { "X-Dev-Email": normalEmail },
        });
        if (probeRes.ok) {
          // SKIP_KC=true — dev bypass active
          const env = await probeRes.json() as ApiEnvelope<Record<string, unknown>>;
          if (env.success && env.data) {
            const user = mapUserDoc(env.data);
            setCurrentUser(user);
            sessionStorage.setItem(KEY_USER, JSON.stringify(user));
            sessionStorage.setItem(KEY_DEV_EMAIL, normalEmail);
            return "ok";
          }
          return "error";
        }
        // 401/403 = SKIP_KC=false → fall through to MODE B (Keycloak)
      } catch {
        // Network error → backend offline, fall through to MODE C (mock)
      }

      // ── MODE B: real Keycloak login ────────────────────────────────────
      try {
        const res = await fetch(`${API_BASE}/api/auth/login`, {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ email: normalEmail, password }),
        });
        const env = await res.json() as ApiEnvelope<TokenData>;

        if (env.data?.mfa_required) {
          mfaBuffer.current = { email: normalEmail, password };
          setMfaPending(true);
          return "mfa_required";
        }
        if (!env.success && env.error?.code === "ACCOUNT_DISABLED") return "error";
        if (env.success && env.data?.access_token) {
          sessionStorage.setItem(KEY_ACCESS,  env.data.access_token);
          if (env.data.refresh_token) sessionStorage.setItem(KEY_REFRESH, env.data.refresh_token);
          const user = await fetchMe({ "Authorization": `Bearer ${env.data.access_token}` });
          return user ? "ok" : "error";
        }
        return "error";

      } catch {
        // ── MODE C: backend completely offline → hardcoded mock ──────────
        console.warn("[AuthContext] Backend offline — using mock login");
        await new Promise(r => setTimeout(r, 400));
        if (password === "Password1!") {
          setCurrentUser(MOCK_ADMIN);
          sessionStorage.setItem(KEY_USER, JSON.stringify(MOCK_ADMIN));
          sessionStorage.setItem(KEY_DEV_EMAIL, normalEmail);
          return "ok";
        }
        return "error";
      }
    },
    [fetchMe],
  );

  // ── verifyMFA ────────────────────────────────────────────────────────────
  const verifyMFA = useCallback(async (otp: string): Promise<boolean> => {
    const buf = mfaBuffer.current;
    if (!buf) return false;

    try {
      const res = await fetch(`${API_BASE}/api/auth/mfa/verify`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email: buf.email, password: buf.password, otp }),
      });
      const env = await res.json() as ApiEnvelope<TokenData>;

      if (env.success && env.data?.access_token) {
        sessionStorage.setItem(KEY_ACCESS, env.data.access_token);
        if (env.data.refresh_token) sessionStorage.setItem(KEY_REFRESH, env.data.refresh_token);
        const user = await fetchMe({ "Authorization": `Bearer ${env.data.access_token}` });
        if (user) { setMfaPending(false); mfaBuffer.current = null; return true; }
      }
      return false;

    } catch {
      // Mock MFA when backend offline
      console.warn("[AuthContext] Backend offline — using mock MFA");
      await new Promise(r => setTimeout(r, 400));
      if (otp === "123456") {
        setMfaPending(false);
        setCurrentUser(MOCK_ADMIN);
        mfaBuffer.current = null;
        sessionStorage.setItem(KEY_USER, JSON.stringify(MOCK_ADMIN));
        return true;
      }
      return false;
    }
  }, [fetchMe]);

  // ── logout ───────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    const refresh = sessionStorage.getItem(KEY_REFRESH);
    if (refresh) {
      fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
      }).catch(() => {});
    }
    setCurrentUser(null);
    setMfaPending(false);
    mfaBuffer.current = null;
    clearStorage();
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, isAuthenticated: !!currentUser, isValidating, mfaPending, login, verifyMFA, logout, apiHeaders }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
