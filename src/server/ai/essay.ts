import { getOpportunity } from "../opportunities";
import * as db from "../db";
import { complete, AiError } from "./anthropic";
import { essayFeedbackSchema, type EssayFeedback, type Lang } from "../../shared/schema";
import { interestLabel } from "../../shared/labels";

function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new AiError("The AI did not return structured feedback. Please try again.");
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new AiError("The AI returned feedback that could not be read. Please try again.");
  }
}

export async function essayFeedback(
  userId: string,
  essay: { title: string; prompt: string; opportunityId: string | null },
  content: string,
  lang: Lang,
): Promise<EssayFeedback> {
  const profile = db.getProfile(userId);
  const opp = essay.opportunityId ? getOpportunity(essay.opportunityId) : null;

  const system = [
    "You are a writing coach for a high-school student's application essay.",
    "Your job is to help the student improve THEIR OWN writing. Do not write or rewrite the essay, and do not supply replacement paragraphs. Short grammar fixes of a few words are allowed.",
    "Judge only the text provided. Quote the student's exact words when you point at something (verbatim, copied character for character, max 25 words). If you cannot quote exactly, use null for the quote.",
    "Be specific, kind and honest. No scores, no grades, no predictions about admission. Do not invent facts about the student or the program.",
    "Dimensions: structure (opening, flow, ending, one clear argument), clarity (precise, concrete, cuttable sentences), voice (does it sound like a real person with specific experiences vs. generic phrases), language (grammar, word choice).",
    "Ask 2–4 coaching questions that would make the student dig for a more specific, personal detail.",
    `Write all feedback in ${lang === "ru" ? "Russian" : lang === "uz" ? "Uzbek (Latin script)" : "English"}, except quotes and grammar 'original'/'suggestion', which stay in the essay's own language.`,
    'Return ONLY JSON of this shape: {"summary":string,"dimensions":[{"id":"structure"|"clarity"|"voice"|"language","assessment":string,"strengths":string[],"suggestions":[{"quote":string|null,"advice":string}]}],"grammar":[{"original":string,"suggestion":string,"reason":string}],"questions":string[]}',
    "Include all four dimensions, in that order. Up to 3 strengths and 4 suggestions per dimension; up to 8 grammar items.",
  ].join("\n");

  const context = {
    essay_title: essay.title,
    prompt_given_to_student: essay.prompt || null,
    program: opp
      ? { name: opp.name, organization: opp.organization, requirements: opp.requirements.map((r) => r.en) }
      : null,
    student_context: profile
      ? { interests: profile.interests.map((i) => interestLabel(i, "en")), goals: profile.goals || null }
      : null,
  };

  const { text } = await complete({
    system,
    messages: [
      {
        role: "user",
        content: `Context (JSON):\n${JSON.stringify(context)}\n\nEssay text:\n"""\n${content}\n"""`,
      },
    ],
    maxTokens: 2800,
  });

  const parsed = essayFeedbackSchema.safeParse(extractJson(text));
  if (!parsed.success) throw new AiError("The AI returned feedback in an unexpected format. Please try again.");

  // Never show a "quote" the student did not write: drop anything that is not literally in the text.
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  const haystack = norm(content);
  const fb = parsed.data;
  for (const d of fb.dimensions) {
    for (const s of d.suggestions) {
      if (s.quote && !haystack.includes(norm(s.quote))) s.quote = null;
    }
  }
  fb.grammar = fb.grammar.filter((g) => g.original && haystack.includes(norm(g.original)));
  return fb;
}
