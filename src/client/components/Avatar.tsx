import { useState } from "react";
import { useSession } from "../session";

/** The Google account photo when there is one, otherwise the first letter of the name. */
export function Avatar() {
  const { profile } = useSession();
  const [broken, setBroken] = useState(false);
  const letter = (profile?.displayName || "·").trim().slice(0, 1).toUpperCase();
  return <span className="ava">{profile?.picture && !broken ? <img src={profile.picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : letter}</span>;
}
