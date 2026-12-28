import { canAppointExco, profileReviewStages } from "@/lib/verification-permissions";
import {
  resolveRank,
  rankLabel,
  buildPromotion,
  promotionTargets,
  canPromoteTo,
  checkEligibility,
  gradingOptions,
  criteriaFor,
  bandFor,
  computeResult,
  defaultNotExamined,
  nextInBelt,
  outcomeForBand,
  decideOutcome,
  decisionDiffers,
  isPromoting,
  targetLabel,
  BEHAVIOURAL_CRITERIA,
  GRADING_CRITERIA,
  beltOf,
  beltById,
  beltPoomsae,
  awardableRanks,
  awardChoices,
  BELTS,
  RANKS,
  rankById,
} from "@/lib/grading";
import { printable, textWidth, wrapText } from "@/lib/pdf-overlay";
import { buildReportSheet, gradedRankParts } from "@/lib/report-card";
import { excoPermissions, canManageReceiptSignature } from "@/lib/exco";
import {
  isReturningSemesterMember,
  RETURNING_SEMESTER_MEMBER_COUNT,
} from "@/lib/returning-semester-members";
import { optionalPaymentReceiptSchema } from "@/lib/validation/application";

let failures = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    console.log(`FAIL ${name}\n  got      ${a}\n  expected ${e}`);
  } else {
    console.log(`ok   ${name} = ${a}`);
  }
}

const belt = (id: string) => beltById(id)!;
const rank = (id: string) => rankById(id)!;

console.log("--- belt ladder integrity ---");
check(
  "every rank belongs to exactly one belt",
  RANKS.every((r) => beltOf(r) !== undefined),
  true
);
check(
  "belt grades cover every rank",
  BELTS.flatMap((b) => b.grades).sort(),
  RANKS.map((r) => r.id).sort()
);

console.log("\n--- rank parsing (geup is still the record of rank) ---");
check("Yellow Belt 8th Geup", resolveRank("Yellow Belt 8th Geup").rank.id, "8th-geup");
check("Black Belt 3rd Dan", resolveRank("Black Belt 3rd Dan").rank.id, "3rd-dan");
check("bare 'Red Belt' -> lowest red", resolveRank("Red Belt").rank.id, "2nd-geup");
check("null -> entry", resolveRank(null).rank.id, "10th-geup");
check("belt of 7th geup", beltOf(rank("7th-geup")).id, "yellow");
check("belt of 3rd dan", beltOf(rank("3rd-dan")).id, "black");

console.log("\n--- promotion targets are BELTS ---");
check(
  "from White (10th geup)",
  promotionTargets(rank("10th-geup")).map((b) => b.id),
  ["yellow", "blue"]
);
check(
  "from junior Yellow - the stripe first",
  promotionTargets(rank("8th-geup")).map((b) => b.id),
  ["yellow", "blue", "brown"]
);
check(
  "from Yellow 7th geup",
  promotionTargets(rank("7th-geup")).map((b) => b.id),
  ["blue", "brown"]
);
check(
  "from Brown - double into Black blocked",
  promotionTargets(rank("3rd-geup")).map((b) => b.id),
  ["red"]
);
check(
  "from Red - single into Black only",
  promotionTargets(rank("1st-geup")).map((b) => b.id),
  ["black"]
);
check("from 1st Dan - the next Dan", promotionTargets(rank("1st-dan")).map((b) => b.id), ["black"]);
check("from 9th Dan - nothing", promotionTargets(rank("9th-dan")), []);
check("a senior has no higher grade in the colour", nextInBelt(rank("7th-geup")), null);
check("Black only awards 1st Dan from Red", awardableRanks(belt("black")).map((r) => r.id), ["1st-dan"]);
const stripe = buildPromotion(rank("8th-geup"), belt("yellow"));
check("stripe grading awards the senior grade only", stripe.awardable.map((r) => r.id), ["7th-geup"]);
check("stripe grading has one form", stripe.requiredPoomsae, ["Taegeuk Ee Jang"]);
check("stripe grading time = 3 months", stripe.minMonthsRequired, 3);
check("stripe target label", targetLabel(rank("8th-geup"), belt("yellow")), "Senior Yellow Belt (white stripe)");
check("senior moves colour after its own 3 months", buildPromotion(rank("7th-geup"), belt("blue")).minMonthsRequired, 3);
check("junior needs the full 6 to move colour", buildPromotion(rank("8th-geup"), belt("blue")).minMonthsRequired, 6);
check("White may be awarded any geup, no Dan", awardChoices(rank("10th-geup")).map((r) => r.id), ["8th-geup", "7th-geup", "6th-geup", "5th-geup", "4th-geup", "3rd-geup", "2nd-geup", "1st-geup"]);
check("Red may be awarded up to 1st Dan", awardChoices(rank("2nd-geup")).map((r) => r.id), ["1st-geup", "1st-dan"]);
check("Dan goes up one at a time", awardChoices(rank("1st-dan")).map((r) => r.id), ["2nd-dan"]);
check("nothing above 9th Dan", awardChoices(rank("9th-dan")).length, 0);
check("Dan holder grades to the next Dan", buildPromotion(rank("1st-dan"), belt("black")).awardable.map((r) => r.id), ["2nd-dan"]);
check("no double into Black", canPromoteTo(rank("3rd-geup"), belt("black")), false);
check("single into Black is fine", canPromoteTo(rank("1st-geup"), belt("black")), true);

console.log("\n--- single vs double ---");
const single = buildPromotion(rank("10th-geup"), belt("yellow"));
check("single steps", single.steps, 1);
check("single isDouble", single.isDouble, false);
check("single poomsae = whole Yellow belt", single.requiredPoomsae, [
  "Taegeuk Il Jang",
  "Taegeuk Ee Jang",
]);
check("single awardable geups", single.awardable.map((r) => r.id), ["8th-geup", "7th-geup"]);
check("single time-in-grade (White = 3)", single.minMonthsRequired, 3);

const double = buildPromotion(rank("10th-geup"), belt("blue"));
check("double steps", double.steps, 2);
check("double isDouble", double.isDouble, true);
check("double poomsae = Yellow + Blue", double.requiredPoomsae, [
  "Taegeuk Il Jang",
  "Taegeuk Ee Jang",
  "Taegeuk Sam Jang",
  "Taegeuk Sa Jang",
]);
check("double awardable geups", double.awardable.map((r) => r.id), ["6th-geup", "5th-geup"]);
check("double time-in-grade = White 3 + Yellow 6", double.minMonthsRequired, 9);

console.log("\n--- coach picks the geup ---");
check("Yellow awardable", awardableRanks(belt("yellow")).map((r) => r.grade), [
  "8th Geup",
  "7th Geup",
]);
check("Yellow poomsae", beltPoomsae(belt("yellow")), ["Taegeuk Il Jang", "Taegeuk Ee Jang"]);
check("White has a single grade only", awardableRanks(belt("white")).length, 1);

console.log("\n--- returning semester members ---");
check("returning semester member list has 53 names", RETURNING_SEMESTER_MEMBER_COUNT, 53);
check(
  "returning member name match ignores case and repeated spaces",
  isReturningSemesterMember("  ETHEL   CHINONSO CHUKWU "),
  true
);
check(
  "returning member match requires the complete name",
  isReturningSemesterMember("Ethel Chinonso"),
  false
);
check(
  "an empty optional payment receipt is accepted",
  optionalPaymentReceiptSchema.safeParse("").success,
  true
);
check(
  "a non-empty invalid payment receipt is rejected",
  optionalPaymentReceiptSchema.safeParse("not-a-receipt").success,
  false
);
console.log("\n--- leave permissions ---");
check("Treasurer can manage receipt signature", canManageReceiptSignature("exco", "treasurer"), true);
check("President cannot manage receipt signature", canManageReceiptSignature("exco", "president"), false);
check("Admin Secretary cannot manage receipt signature", canManageReceiptSignature("admin", "general_secretary"), false);
check("Admin holding Treasurer can manage receipt signature", canManageReceiptSignature("admin", "treasurer"), true);
check("Secretary cannot verify account recovery", excoPermissions("admin", "general_secretary").includes("password_resets:manage"), false);
check("Admin without an office has no Exco permissions", excoPermissions("admin", null), []);
check(
  "President cannot review leave",
  excoPermissions("exco", "president").includes("leave:review"),
  false
);
check(
  "Welfare cannot review leave",
  excoPermissions("exco", "welfare_officer").includes("leave:review"),
  false
);
check(
  "Welfare can see approved leave",
  excoPermissions("exco", "welfare_officer").includes("leave:view_approved"),
  true
);

console.log("\n--- marks and results ---");
const every = <T extends { id: string }>(criteria: readonly T[], mark: number) =>
  Object.fromEntries(criteria.map((c) => [c.id, mark]));
const full = (technical: number, behavioural: number) => ({
  scores: every(GRADING_CRITERIA, technical),
  behaviouralScores: every(BEHAVIOURAL_CRITERIA, behavioural),
});
check("report card order", criteriaFor().map((c) => c.id), [
  "theory", "handTechniques", "kicks", "stances", "combinations", "poomsae", "hoshinsul", "kyorugi", "kyukpa",
]);
check("white belts skip self-defence and breaking", defaultNotExamined(rank("10th-geup")), ["hoshinsul", "kyukpa"]);
check("coloured belts are tested on everything", defaultNotExamined(rank("8th-geup")), []);
check("full marks", computeResult(full(10, 10)).percentage, 100);
check("technical counts for 60% and behaviour for 40%", [computeResult(full(10, 0)).percentage, computeResult(full(0, 10)).percentage, computeResult(full(8, 5)).percentage], [60, 40, 68]);
const coachAvg = computeResult({ ...full(10, 8), coachBehaviour: [every(BEHAVIOURAL_CRITERIA, 4)] });
check("behaviour averages every coach's marks", [coachAvg.behavioural[0].score, coachAvg.behavioural[0].aggregate, coachAvg.percentage], [8, 6, 84]);
check("totals are out of 90 and 50", [computeResult(full(7, 7)).technicalTotal.max, computeResult(full(7, 7)).behaviouralTotal.max], [90, 50]);
check("bands", [100, 80, 79.99, 65, 64.99, 50, 49.99, 0].map(bandFor), [
  "excellent", "excellent", "good", "good", "fair", "fair", "fail", "fail",
]);
check("bands as outcomes", (["excellent", "good", "fair", "fail"] as const).map(outcomeForBand), ["distinction", "pass", "pass", "fail"]);
check("no decision goes by the marks", (["excellent", "good", "fair", "fail"] as const).map((b) => decideOutcome(b, null)), ["distinction", "pass", "pass", "fail"]);
check("a pass below the pass mark is on trial", decideOutcome("fail", "pass"), "trial_pass");
check("a pass on passing marks is an ordinary pass", decideOutcome("good", "pass"), "pass");
check("a fail stands whatever the marks", decideOutcome("excellent", "fail"), "fail");
check("a trial pass promotes", isPromoting("trial_pass"), true);
check("only decisions against the marks need a remark", [decisionDiffers("fail", "pass"), decisionDiffers("good", "fail"), decisionDiffers("good", "pass"), decisionDiffers("fail", "fail"), decisionDiffers("fail", null)], [true, true, false, false, false]);
const blank = computeResult({ scores: {}, behaviouralScores: {} });
check("no marks gives no result", [blank.percentage, blank.band, blank.missing.length], [null, null, 14]);
check("a zero counts as a mark", computeResult(full(0, 0)).percentage, 0);
const oneShort = full(9, 9);
check("one missing mark gives no result", computeResult({ ...oneShort, scores: { ...oneShort.scores, kicks: null } }).missing, ["Kicks Techniques"]);
const skipped = computeResult({ ...full(8, 8), notExamined: ["hoshinsul", "kyukpa"] });
check("skipped tests lower the maximum, not the result", [skipped.technicalTotal.max, skipped.percentage], [70, 80]);
const withExaminers = computeResult({ ...full(8, 8), examinerScores: [every(GRADING_CRITERIA, 5), every(GRADING_CRITERIA, 6)] });
check("examiners count equally with the club", withExaminers.technical[0], { id: "theory", score: 8, aggregate: 6.3 });
check("examiners do not touch behaviour", withExaminers.behaviouralTotal, { score: 40, aggregate: 40, max: 50 });

console.log("\n--- report card ---");
const legacy = {
  name: "Test Member", age: 20, fromRank: "8th-geup", toBelt: "yellow", awardedRank: "7th-geup",
  outcome: "pass", notExamined: [], examinerNotes: null, examinerScores: [],
  chiefExaminer: null, gradingTitle: "Test", gradingDate: "2026-12-25",
  scoreTheory: 8, scoreHandTechniques: null, scoreKicks: null, scoreStances: null, scoreCombinations: null,
  scorePoomsae: null, scoreHoshinsul: null, scoreKyorugi: null, scoreKyukpa: null, scoreAttendance: null,
  scoreLeadership: null, scoreCourtesy: null, scoreAttitude: null, scoreConduct: null,
};
const oldSheet = buildReportSheet(legacy);
check("old records with gaps show no total or band", [oldSheet.technicalTotal, oldSheet.band], [null, null]);
check("graded rank blanks", gradedRankParts(oldSheet), { grade: "7th Keup", belt: "Senior Yellow" });
check("a fail awards no rank", gradedRankParts(buildReportSheet({ ...legacy, outcome: "fail" })), { grade: "-", belt: "Not promoted" });
check("letters the PDF font lacks keep their base letter", printable("Ọlá Ṣadé – “x”"), 'Olá Sadé - "x"');
const wrapped = wrapText("word ".repeat(200), 9.5, () => 300, 3);
check("long remarks are cut to three lines that fit", [wrapped.length, wrapped.every((l) => textWidth(l, 9.5) <= 300), wrapped[2].endsWith("...")], [3, true, true]);
check("an unbroken word is split to fit", wrapText("x".repeat(200), 9.5, () => 300, 9).every((l) => textWidth(l, 9.5) <= 300), true);

console.log("\n--- eligibility ---");
const base = {
  currentRank: rank("10th-geup"),
  status: "active" as const,
  sessionsRecorded: 20,
  attendancePct: 85,
  outstandingDues: 0,
  // 12 months at White, which clears the single (3) and the double (3 + 6 = 9).
  rankAttainedAt: "2025-08-26",
  joinedAt: "2025-08-26",
  asOf: new Date("2026-08-26"),
};
check("single at 85% -> eligible", checkEligibility(base).eligible, true);
check(
  "double at 85% -> blocked on attendance",
  checkEligibility({ ...base, target: belt("blue") }).blockers.map((b) => b.code),
  ["double_attendance"]
);
check(
  "double at 92% -> eligible",
  checkEligibility({ ...base, attendancePct: 92, target: belt("blue") }).eligible,
  true
);
check(
  "double needs both belts' time-in-grade",
  checkEligibility({
    ...base,
    attendancePct: 92,
    target: belt("blue"),
    rankAttainedAt: "2026-03-01",
  }).blockers.map((b) => b.code),
  ["time_in_grade"]
);
check(
  "the same 5 months is fine for a single",
  checkEligibility({ ...base, rankAttainedAt: "2026-03-26" }).eligible,
  true
);
check(
  "new account, no sessions -> distinct blocker",
  checkEligibility({
    ...base,
    sessionsRecorded: 0,
    attendancePct: null,
    attendanceCountsFrom: "2026-08-20",
  }).blockers.map((b) => b.code),
  ["no_attendance_data"]
);
check(
  "double into Black rejected",
  checkEligibility({
    ...base,
    currentRank: rank("3rd-geup"),
    target: belt("black"),
  }).blockers.map((b) => b.code),
  ["target_not_permitted"]
);
check(
  "9th Dan has nowhere to go",
  checkEligibility({ ...base, currentRank: rank("9th-dan") }).blockers.map((b) => b.code),
  ["top_of_ladder"]
);

console.log("\n--- gradingOptions ---");
check(
  "two belt options at 92%",
  gradingOptions({ ...base, attendancePct: 92 }).map((o) => `${o.target.id}:${o.eligible}`),
  ["yellow:true", "blue:true"]
);
check(
  "double blocked at 85%",
  gradingOptions(base).map((o) => `${o.target.id}:${o.eligible}`),
  ["yellow:true", "blue:false"]
);

console.log("\n--- eligibility guidance sample ---");
console.log(
  " ",
  checkEligibility({ ...base, attendancePct: 92, target: belt("blue"), rankAttainedAt: "2026-03-26" })
    .blockers[0].message
);
console.log(" ", rankLabel(rank("1st-dan")));



check("admin appoints Exco", canAppointExco("admin"), true);
check("coach appoints Exco", canAppointExco("coach"), true);
check("Exco cannot appoint Exco", canAppointExco("exco"), false);
check("coach can independently review profile changes", profileReviewStages("coach", null).join(), "coach");
check("Secretary can independently review profile changes", profileReviewStages("exco", "general_secretary").join(), "general_secretary");
check("President can independently review profile changes", profileReviewStages("exco", "president").join(), "president");
check("admin can independently review profile changes", profileReviewStages("admin", null).join(), "admin");
check("Treasurer cannot review profile changes", profileReviewStages("exco", "treasurer").length, 0);
check("Treasurer retains payment verification", excoPermissions("exco", "treasurer").includes("dues:manage"), true);
check("President cannot verify payments", excoPermissions("exco", "president").includes("dues:manage"), false);
check("Secretary cannot verify membership", excoPermissions("exco", "general_secretary").includes("applications:manage"), false);

console.log(failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
