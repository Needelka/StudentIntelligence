import * as db from "./db";
import { getOpportunity } from "./opportunities";
import { addToPlan } from "./plan";
import type { Lang } from "../shared/schema";

/**
 * Creates a clearly-labelled DEMO student. Nothing here is a real person or a real result:
 * the profile is flagged is_demo, every achievement says so, and the UI shows a "demo data" banner.
 */
export function seedDemoUser(lang: Lang) {
  const { id, token } = db.createUser({ isDemo: true, displayName: "Demo Student" });
  db.updateProfile(id, {
    displayName: "Demo Student",
    birthDate: "2010-03-14",
    country: "UZ",
    citizenship: "UZ",
    grade: 10,
    languages: ["Uzbek", "Russian", "English"],
    interests: ["tech", "space", "entrepreneurship", "study_abroad"],
    skills: ["Python", "Arduino", "Public speaking"],
    goals: "Study computer science abroad and join an international space-tech team.",
    currentProjects: "Building a small dashboard for satellite and weather data.",
    onboarded: true,
  });
  const demoNote = "Demo data — not a real achievement.";
  db.addAchievement(id, {
    kind: "competition",
    title: "NASA Space Apps Challenge — winning team",
    organization: "NASA Space Apps Challenge",
    date: "2026-11-15",
    description: `${demoNote} Built a data demo with a team in 48 hours.`,
    evidenceUrl: null,
    skills: ["Teamwork", "Data analysis", "Python"],
    tags: ["space", "tech", "science"],
  });
  db.addAchievement(id, {
    kind: "project",
    title: "School weather station",
    organization: "School robotics club",
    date: "2026-05-20",
    description: `${demoNote} Arduino sensors logging temperature and humidity.`,
    evidenceUrl: null,
    skills: ["Arduino", "C++", "Data logging"],
    tags: ["tech", "science"],
  });
  db.addAchievement(id, {
    kind: "certificate",
    title: "Python basics course certificate",
    organization: "Online course",
    date: "2026-02-10",
    description: demoNote,
    evidenceUrl: null,
    skills: ["Python"],
    tags: ["tech"],
  });
  db.addGoal(id, "Choose three programs to apply to this winter", "2027-01-05");
  const opp = getOpportunity("yygs-2027");
  if (opp) addToPlan(id, opp, lang);
  const essay = db.createEssay(id, "Personal statement — draft", "Describe a time you solved a problem for other people.", "yygs-2027");
  db.updateEssay(id, essay.id, {
    content:
      "Last year I noticed that our school weather station was giving wrong readings in the afternoon. I did not know why, so I started logging the data every hour. Technology is very important in the modern world and I am passionate about it. After two weeks I saw the sensor was sitting in direct sunlight, and moving it fixed the numbers.",
  });
  db.addVersion(id, essay.id, db.getEssay(id, essay.id)!.content, "First draft");
  return { id, token };
}
