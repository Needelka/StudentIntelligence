import { useState } from "react";
import { LangGate, ASKED } from "./x/LangGate";
import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ToastProvider } from "./components/ui";
import { I18nProvider, pathLang, useI18n } from "./i18n";
import { SessionProvider, useSession } from "./session";
import { Advisor } from "./pages/Advisor";
import { Growth } from "./pages/Growth";
import { Onboarding } from "./pages/Onboarding";
import { OpportunityDetail } from "./pages/OpportunityDetail";
import { Explore } from "./pages/Explore";
import { Compare } from "./pages/Compare";
import { Home } from "./pages/Home";
import { Advice } from "./pages/Advice";
import { Ustoz } from "./pages/Ustoz";
import { Plan } from "./pages/Plan";
import { Profile } from "./pages/Profile";
import { Roadmap } from "./pages/Roadmap";
import { Welcome } from "./pages/Welcome";
import { Landing } from "./pages/Landing";
import { Auth } from "./pages/Auth";
import { Privacy } from "./x/Privacy";
import { NotFound } from "./x/NotFound";

const TITLES: Record<string, string> = {
  "": "", signin: "au.17", signup: "au.18", forgot: "au.19", reset: "au.20", verify: "au.21", "3d": "",
  privacy: "x.privacy", onboarding: "x.t.onb", ustoz: "x.t.ustoz", advice: "u.advice", advisor: "u.chat",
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
    const key = TITLES[first];
    document.title = key === "" ? "StudentRise" : `${t(key ?? "x.nf.h")} — StudentRise`;
  }, [loc.pathname, t]);
  const [asked, setAsked] = useState(() => { try { return !!sessionStorage.getItem(ASKED); } catch { return false; } });
  // signing out forgets the answer, so the next account is asked again
  useEffect(() => { if (!loading && !profile) { try { sessionStorage.removeItem(ASKED); } catch { /* ignore */ } setAsked(false); } }, [loading, profile]);
  if (loading) return null;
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
        <Route index element={<Welcome />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    );
  if (!asked && !profile.isDemo) return <LangGate onDone={() => setAsked(true)} />;
  // nobody gets past the questionnaire with required answers missing
  const incomplete = !profile.onboarded || !profile.birthDate || !profile.country || !profile.interests.length;
  if (incomplete && !profile.isDemo && !["/onboarding", "/verify", "/reset", "/privacy"].includes(loc.pathname)) return <Navigate to="/onboarding" replace />;
  return (
    // remount on language change so server-localised strings (eligibility, next move) are re-fetched
    <Routes key={lang}>
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/ustoz" element={<Ustoz />} />
      <Route path="/verify" element={<Auth mode="verify" />} />
      <Route path="/reset" element={<Auth mode="reset" />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/signin" element={<Navigate to="/" replace />} />
      <Route path="/signup" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFound />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="advice" element={<Advice />} />
        <Route path="advisor" element={<Advisor />} />
        <Route path="opportunities" element={<Explore />} />
        <Route path="compare" element={<Compare />} />
        <Route path="opportunities/:id" element={<OpportunityDetail />} />
        <Route path="growth" element={<Growth />} />
        <Route path="plan" element={<Plan />} />
        <Route path="profile" element={<Profile />} />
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
