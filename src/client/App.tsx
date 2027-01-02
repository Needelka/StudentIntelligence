import { Steps } from "./pages/Steps";
import { useState } from "react";
import { ASKED, LangGate } from "./x/LangGate";
import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ToastProvider } from "./components/ui";
import { I18nProvider, pathLang, useI18n } from "./i18n";
import { SessionProvider, useSession } from "./session";
import { Advisor } from "./pages/Advisor";
import { Onboarding } from "./pages/Onboarding";
import { OpportunityDetail } from "./pages/OpportunityDetail";
import { Explore } from "./pages/Explore";
import { Compare } from "./pages/Compare";
import { Home } from "./pages/Home";
import { Ustoz } from "./pages/Ustoz";
import { Plan } from "./pages/Plan";
import { Profile } from "./pages/Profile";
import { OneProfile } from "./pages/OneProfile";
import { Roadmap } from "./pages/Roadmap";
import { Welcome } from "./pages/Welcome";
import { Landing } from "./pages/Landing";
import { Auth } from "./pages/Auth";
import { Privacy } from "./x/Privacy";
import { Team } from "./x/Team";
import { NotFound } from "./x/NotFound";

const TITLES: Record<string, string> = {
  "": "", signin: "au.17", signup: "au.18", forgot: "au.19", reset: "au.20", verify: "au.21", "3d": "",
  privacy: "x.privacy", team: "z.nav.team", onboarding: "x.t.onb", ustoz: "x.t.ustoz", advice: "u.advice", advisor: "u.chat",
  opportunities: "sr.allTab", growth: "db.grow", plan: "sr.mine", profile: "x.t.profile", roadmap: "sr.mine", compare: "cmp.h",
};

function Gate() {
  return <Pages />;
}

function Pages() {
  const { profile, loading } = useSession();
  const { lang } = useI18n();
  const loc = useLocation();
  const { t } = useI18n();
  // every page has its own tab name; an event page sets its own name once loaded
  useEffect(() => {
    const first = loc.pathname.split("/")[1] ?? "";
    if (loc.pathname.startsWith("/opportunities/")) return;
    const key = TITLES[first === "steps" ? "plan" : first];
    document.title = key === "" ? "StudentRise" : `${t(key ?? "x.nf.h")} — StudentRise`;
  }, [loc.pathname, t]);
  const [, asked] = useState(0);
  if (loading) return null;
  if (profile && !profile.isDemo) {
    let seen = true;
    try {
      seen = sessionStorage.getItem(ASKED) === "1";
    } catch {
      /* storage blocked: do not trap the user on this screen */
    }
    if (!seen) return <LangGate onDone={() => asked((n) => n + 1)} />;
  }
  if (!profile)
    return (
      <Routes>
        <Route path="/signin" element={<Auth mode="in" />} />
        <Route path="/signup" element={<Auth mode="up" />} />
        <Route path="/forgot" element={<Auth mode="forgot" />} />
        <Route path="/reset" element={<Auth mode="reset" />} />
        <Route path="/verify" element={<Auth mode="verify" />} />
        {/* the 3D version is kept, so it can be brought back */}
        <Route path="/3d" element={<Landing />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/team" element={<Team />} />
        <Route index element={<Welcome />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    );
  // nobody gets past the questionnaire with required answers missing
  const incomplete = !profile.onboarded || !profile.birthDate || !profile.country || !profile.interests.length;
  // the logo in the questionnaire leads out to the home page
  if (incomplete && loc.pathname === "/" && (loc.state as { home?: boolean } | null)?.home) return <Welcome />;
  if (incomplete && !profile.isDemo && !["/onboarding", "/verify", "/reset", "/privacy", "/team"].includes(loc.pathname)) return <Navigate to="/onboarding" replace />;
  return (
    // remount on language change so server-localised strings (eligibility, next move) are re-fetched
    <Routes key={lang}>
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/ustoz" element={<Ustoz />} />
      <Route path="/verify" element={<Auth mode="verify" />} />
      <Route path="/reset" element={<Auth mode="reset" />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/team" element={<Team />} />
      <Route path="/signin" element={<Navigate to="/" replace />} />
      <Route path="/signup" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFound />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="advice" element={<Navigate to="/advisor?tab=advice" replace />} />
        <Route path="advisor" element={<Advisor />} />
        <Route path="opportunities" element={<Explore />} />
        <Route path="compare" element={<Compare />} />
        <Route path="opportunities/:id" element={<OpportunityDetail />} />
        <Route path="growth" element={<Navigate to="/profile?tab=growth" replace />} />
        <Route path="/steps/:id" element={<Steps />} />
        <Route path="plan" element={<Plan />} />
        <Route path="profile" element={<OneProfile />} />
        <Route path="profile/edit" element={<Profile />} />
        <Route path="roadmap" element={<Roadmap />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <SessionProvider>
          <BrowserRouter basename={`/${pathLang() ?? "en"}`}>
            <Gate />
          </BrowserRouter>
        </SessionProvider>
      </ToastProvider>
    </I18nProvider>
  );
}
