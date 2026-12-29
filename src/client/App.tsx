import { NotFound, Privacy } from "./pages/Privacy";
import { useEffect, useState } from "react";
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
import { Home } from "./pages/Home";
import { Advice } from "./pages/Advice";
import { Ustoz } from "./pages/Ustoz";
import { Plan } from "./pages/Plan";
import { Profile } from "./pages/Profile";
import { Roadmap } from "./pages/Roadmap";
import { Welcome } from "./pages/Welcome";
import { Landing } from "./pages/Landing";
import { Auth } from "./pages/Auth";
import { ASKED, LangGate } from "./x/LangGate";

function Gate() {
  return <Pages />;
}

function Pages() {
  const { profile, loading } = useSession();
  const { lang } = useI18n();
  const loc = useLocation();
  const [asked, setAsked] = useState(() => {
    try {
      return sessionStorage.getItem(ASKED) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    // signed out: ask again after the next sign-in
    if (!loading && !profile) {
      try {
        sessionStorage.removeItem(ASKED);
      } catch {
        /* storage blocked */
      }
      setAsked(false);
    }
  }, [loading, profile]);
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
        {["/", "/opportunities/*", "/advice", "/advisor", "/plan", "/profile", "/growth", "/roadmap", "/onboarding", "/ustoz"].map((p) => <Route key={p} path={p} element={<Welcome />} />)}
        <Route path="*" element={<NotFound />} />
      </Routes>
    );
  if (!asked && !["/verify", "/reset"].includes(loc.pathname)) return <LangGate onDone={() => setAsked(true)} />;
  // nobody gets past the questionnaire with required answers missing
  const incomplete = !profile.onboarded || !profile.birthDate || !profile.country || !profile.interests.length || !profile.languages.length;
  if (incomplete && !profile.isDemo && !["/onboarding", "/verify", "/reset"].includes(loc.pathname)) return <Navigate to="/onboarding" replace />;
  return (
    // remount on language change so server-localised strings (eligibility, next move) are re-fetched
    <Routes key={lang}>
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/ustoz" element={<Ustoz />} />
      <Route path="/verify" element={<Auth mode="verify" />} />
      <Route path="/reset" element={<Auth mode="reset" />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="advice" element={<Advice />} />
        <Route path="advisor" element={<Advisor />} />
        <Route path="opportunities" element={<Explore />} />
        <Route path="opportunities/:id" element={<OpportunityDetail />} />
        <Route path="growth" element={<Growth />} />
        <Route path="plan" element={<Plan />} />
        <Route path="profile" element={<Profile />} />
        <Route path="roadmap" element={<Roadmap />} />
        <Route path="*" element={<NotFound />} />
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
