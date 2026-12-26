import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Profile, SystemStatus } from "../shared/schema";
import { del, forget, get, post } from "./lib";

interface SessionCtx {
  profile: Profile | null;
  status: SystemStatus | null;
  loading: boolean;
  setProfile: (p: Profile) => void;
  startGuest: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}
const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([get<{ profile: Profile | null }>("/session"), get<SystemStatus>("/system/status")])
      .then(([s, st]) => {
        if (!alive) return;
        setProfile(s.profile);
        setStatus(st);
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const lost = () => {
      forget();
      setProfile(null);
    };
    window.addEventListener("session-lost", lost);
    return () => window.removeEventListener("session-lost", lost);
  }, []);

  const startGuest = useCallback(async () => setProfile((await post<{ profile: Profile }>("/session/guest")).profile), []);
  const logout = useCallback(async () => {
    await post("/session/logout");
    forget();
    setProfile(null);
  }, []);
  const deleteAccount = useCallback(async () => {
    await del("/account");
    forget();
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({ profile, status, loading, setProfile, startGuest, logout, deleteAccount }),
    [profile, status, loading, startGuest, logout, deleteAccount],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSession outside provider");
  return c;
}
export function useProfile() {
  const { profile } = useSession();
  if (!profile) throw new Error("profile required");
  return profile;
}
