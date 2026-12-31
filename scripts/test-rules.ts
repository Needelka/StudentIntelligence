/**
 * Edge cases of the eligibility engine and the plan: what a judge is likely to probe.
 * The programme below is a test fixture, not a real one, and is never shown in the product.
 */
import assert from "node:assert/strict";
import { evaluate } from "../src/server/eligibility";
import { starterPlan } from "../src/server/plan";
import { opportunitySchema, type Opportunity, type Profile } from "../src/shared/schema";

const two = (en: string) => ({ en, ru: en });
const base: Opportunity = opportunitySchema.parse({
  id: "test-fixture",
  name: "Test fixture",
  organization: "Tests",
  category: "competition",
  tags: ["science"],
  format: "online",
  summary: two("Fixture"),
  officialUrl: "https://example.org/",
  cost: { kind: "free", note: two("Free") },
  cycle: { label: "2027", status: "open", deadline: "2027-02-01T00:00:00+00:00", deadlineText: null, milestones: [] },
  eligibility: { age: { min: 13, max: 18, at: "2027-01-01" }, grades: null, countries: { mode: "list", list: ["UZ"] }, citizenship: { mode: "none_stated" }, checks: [] },
  requirements: [],
  verification: { status: "verified", lastVerified: "2026-12-01", gaps: [], conflicts: [] },
  sources: [{ url: "https://example.org/", title: "Fixture", type: "official", used: "everything" }],
});
const with_ = (patch: Partial<Opportunity>): Opportunity => ({ ...base, ...patch });
const rules = (e: Partial<Opportunity["eligibility"]>) => with_({ eligibility: { ...base.eligibility, ...e } });
const student = (patch: Partial<Profile>) => ({ birthDate: "2012-06-01", country: "UZ", citizenship: null, grade: 8, graduationYear: null, interests: ["science"], skills: [], ...patch }) as unknown as Profile;
const now = new Date("2026-12-29T00:00:00Z");

let passed = 0;
let failed = 0;
function test(name: string, run: () => void) {
  try {
    run();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}: ${(e as Error).message}`);
  }
}
const of = (o: Opportunity, p: Profile | null, id: string) => evaluate(o, p, now, "en").criteria.find((c) => c.id === id);
const verdict = (o: Opportunity, p: Profile | null) => evaluate(o, p, now, "en").verdict;

console.log("Eligibility edge cases");
test("turns 13 on the measurement date: met", () => assert.equal(of(base, student({ birthDate: "2014-01-01" }), "age")?.status, "met"));
test("turns 13 one day later: not met", () => {
  assert.equal(of(base, student({ birthDate: "2014-01-02" }), "age")?.status, "not_met");
  assert.equal(verdict(base, student({ birthDate: "2014-01-02" })), "not_eligible");
});
test("turns 19 on the measurement date: not met", () => assert.equal(of(base, student({ birthDate: "2008-01-01" }), "age")?.status, "not_met"));
test("no cut-off date: today's age decides, a 12-year-old never fits a 13+ event", () => {
  assert.equal(of(rules({ age: { min: 13, max: 18 } }), student({ birthDate: "2013-06-01" }), "age")?.status, "met");
  assert.equal(of(rules({ age: { min: 13, max: 18 } }), student({ birthDate: "2014-06-01" }), "age")?.status, "not_met");
});
test("source publishes no age rule: unknown, never met", () => {
  assert.equal(of(rules({ age: null }), student({}), "age")?.status, "unknown");
  assert.equal(verdict(rules({ age: null }), student({})), "cannot_verify");
});
test("profile without a birth date: cannot verify", () => assert.equal(verdict(base, student({ birthDate: null })), "cannot_verify"));
test("country outside the list: not eligible", () => assert.equal(verdict(base, student({ country: "KZ" })), "not_eligible"));
test("no country restriction published is marked as not published", () =>
  assert.equal(of(rules({ countries: { mode: "none_stated" } }), student({}), "country")?.basis, "not_published"));
test("source says any country: marked as not required", () =>
  assert.equal(of(rules({ countries: { mode: "any" } }), student({}), "country")?.basis, "not_required"));
test("unofficial source never confirms", () =>
  assert.equal(verdict(with_({ verification: { ...base.verification, status: "unverified" } }), student({})), "cannot_verify"));
test("link-only record: only the age limit is checked", () => {
  const listed = (age: { min: number } | null) => ({ ...rules({ age }), audience: undefined, verification: { ...base.verification, status: "listed" as const } });
  assert.equal(evaluate(listed(null), student({}), now, "en").criteria.length, 0);
  assert.equal(evaluate(listed({ min: 30 }), student({}), now, "en").verdict, "not_eligible");
});
test("past deadline: closed", () => assert.equal(evaluate(base, student({}), new Date("2027-02-02T00:00:00Z"), "en").availability, "closed"));

console.log("Plan");
test("a month or more: four preparation weeks", () => assert.deepEqual(starterPlan(base, "en", now).tasks.filter((t) => t.kind === "prep").map((t) => t.stage), [0, 1, 2, 3]));
test("under two weeks: three weeks of work", () => assert.equal(starterPlan(base, "en", new Date("2027-01-22T00:00:00Z")).tasks.filter((t) => t.kind === "prep").length, 3));
test("every preparation date is before the deadline", () => assert.ok(starterPlan(base, "en", now).tasks.filter((t) => t.kind === "prep").every((t) => t.due! < "2027-02-01")));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
