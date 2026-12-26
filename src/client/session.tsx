import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Profile, SystemStatus } from "../shared/schema";
import { del, get, post } from "./lib";
<<<<<<< HEAD
=======
import { useI18n } from "./i18n";
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13

interface SessionCtx {
  profile: Profile | null;
  status: SystemStatus | null;
  loading: boolean;
  setProfile: (p: Profile) => void;
  startGuest: () => Promise<void>;
<<<<<<< HEAD
=======
  startDemo: () => Promise<void>;
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}
const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);
<<<<<<< HEAD
=======
  const { lang } = useI18n();
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13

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

  const startGuest = useCallback(async () => setProfile((await post<{ profile: Profile }>("/session/guest")).profile), []);
<<<<<<< HEAD
=======
  // The demo seeder writes starter tasks in the current UI language.
  const startDemo = useCallback(async () => setProfile((await post<{ profile: Profile }>("/session/demo")).profile), [lang]);
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
  const logout = useCallback(async () => {
    await post("/session/logout");
    setProfile(null);
  }, []);
  const deleteAccount = useCallback(async () => {
    await del("/account");
    setProfile(null);
  }, []);

  const value = useMemo(
<<<<<<< HEAD
    () => ({ profile, status, loading, setProfile, startGuest, logout, deleteAccount }),
    [profile, status, loading, startGuest, logout, deleteAccount],
=======
    () => ({ profile, status, loading, setProfile, startGuest, startDemo, logout, deleteAccount }),
    [profile, status, loading, startGuest, startDemo, logout, deleteAccount],
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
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
