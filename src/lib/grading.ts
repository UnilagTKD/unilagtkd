// Belt grading reference data for the club.
//
// Everything in this file is pure: no database, no session, no React. The
// server actions in the dashboard own persistence and authorisation; this
// module owns the rank ladder, the entry requirements and how marks turn into a
// result.
//
// The belt ladder comes from the club's Official Club Manual & Operational
// Handbook (2026 Issue); the Dan time-in-grade references follow Kukkiwon
// practice.

import { ATTENDANCE_THRESHOLDS } from "@/lib/constants";
import { dayNumber } from "@/lib/dates";

// ---------------------------------------------------------------------------
// The rank ladder
// ---------------------------------------------------------------------------

export type Rank = {
  /** Stable identifier stored on grading records. Never renamed. */
  id: string;
  /** Position on the ladder, ascending. The only thing order comparisons use. */
  order: number;
  /** Belt colour, as published in the club manual's belt system table. */
  belt: string;
  /** Geup/Dan grade within that belt. */
  grade: string;
  /**
   * The suggested Poomsae for a candidate being promoted *into* this rank.
   * Names line up with POOMSAE_VIDEOS in `@/lib/constants`, so the dashboard
   * can point a candidate at the reference footage for their test. The entry
   * rank has none - nothing is graded to reach White Belt.
   */
  requiredPoomsae: string | null;
  /**
   * Suggested months a member holds this rank before the next one. Colour
   * belts follow the club's intervals; Dan grades follow
   * the Kukkiwon rule of one year per Dan held (1st -> 2nd is 12 months,
   * 2nd -> 3rd is 24, and so on).
   */
  minMonthsBeforeNext: number;
  /**
   * Dan promotions are certified by Kukkiwon/NTF, not by the club. The panel
   * still examines and records the result, but the rank stays provisional
   * until the external certificate is issued.
   */
  externallyCertified: boolean;
};

// The club manual's belt system table skips 9th Geup, so the ladder does too:
// White (10th) -> Yellow (8th, 7th) -> Blue (6th, 5th) -> Brown (4th, 3rd) ->
// Red (2nd, 1st) -> Black (Dan). That leaves exactly eight colour-belt
// promotions for the eight Taegeuk forms, which is why the Poomsae below line
// up one-to-one with the rungs.
export const RANKS: readonly Rank[] = [
  { id: "10th-geup", order: 0, belt: "White Belt", grade: "10th Geup", requiredPoomsae: null, minMonthsBeforeNext: 3, externallyCertified: false },
  { id: "8th-geup", order: 1, belt: "Yellow Belt", grade: "8th Geup", requiredPoomsae: "Taegeuk Il Jang", minMonthsBeforeNext: 3, externallyCertified: false },
  { id: "7th-geup", order: 2, belt: "Yellow Belt", grade: "7th Geup", requiredPoomsae: "Taegeuk Ee Jang", minMonthsBeforeNext: 3, externallyCertified: false },
  { id: "6th-geup", order: 3, belt: "Blue Belt", grade: "6th Geup", requiredPoomsae: "Taegeuk Sam Jang", minMonthsBeforeNext: 4, externallyCertified: false },
  { id: "5th-geup", order: 4, belt: "Blue Belt", grade: "5th Geup", requiredPoomsae: "Taegeuk Sa Jang", minMonthsBeforeNext: 4, externallyCertified: false },
  { id: "4th-geup", order: 5, belt: "Brown Belt", grade: "4th Geup", requiredPoomsae: "Taegeuk Oh Jang", minMonthsBeforeNext: 4, externallyCertified: false },
  { id: "3rd-geup", order: 6, belt: "Brown Belt", grade: "3rd Geup", requiredPoomsae: "Taegeuk Yuk Jang", minMonthsBeforeNext: 4, externallyCertified: false },
  { id: "2nd-geup", order: 7, belt: "Red Belt", grade: "2nd Geup", requiredPoomsae: "Taegeuk Chil Jang", minMonthsBeforeNext: 6, externallyCertified: false },
  { id: "1st-geup", order: 8, belt: "Red Belt", grade: "1st Geup", requiredPoomsae: "Taegeuk Pal Jang", minMonthsBeforeNext: 6, externallyCertified: false },
  { id: "1st-dan", order: 9, belt: "Black Belt", grade: "1st Dan", requiredPoomsae: "Koryo", minMonthsBeforeNext: 12, externallyCertified: true },
  { id: "2nd-dan", order: 10, belt: "Black Belt", grade: "2nd Dan", requiredPoomsae: "Keumgang", minMonthsBeforeNext: 24, externallyCertified: true },
  { id: "3rd-dan", order: 11, belt: "Black Belt", grade: "3rd Dan", requiredPoomsae: "Taebaek", minMonthsBeforeNext: 36, externallyCertified: true },
  { id: "4th-dan", order: 12, belt: "Black Belt", grade: "4th Dan", requiredPoomsae: "Pyongwon", minMonthsBeforeNext: 48, externallyCertified: true },
  { id: "5th-dan", order: 13, belt: "Black Belt", grade: "5th Dan", requiredPoomsae: "Sipjin", minMonthsBeforeNext: 60, externallyCertified: true },
  { id: "6th-dan", order: 14, belt: "Black Belt", grade: "6th Dan", requiredPoomsae: "Jitae", minMonthsBeforeNext: 72, externallyCertified: true },
  { id: "7th-dan", order: 15, belt: "Black Belt", grade: "7th Dan", requiredPoomsae: "Chonkwon", minMonthsBeforeNext: 84, externallyCertified: true },
  { id: "8th-dan", order: 16, belt: "Black Belt", grade: "8th Dan", requiredPoomsae: "Hansu", minMonthsBeforeNext: 96, externallyCertified: true },
  { id: "9th-dan", order: 17, belt: "Black Belt", grade: "9th Dan", requiredPoomsae: "Ilyeo", minMonthsBeforeNext: 0, externallyCertified: true },
] as const;

/** The rank every member starts at when nothing else is on file. */
export const ENTRY_RANK = RANKS[0];

const RANKS_BY_ID = new Map(RANKS.map((r) => [r.id, r]));

export function rankById(id: string | null | undefined): Rank | null {
  return id ? RANKS_BY_ID.get(id) ?? null : null;
}

/** "White Belt, 10th Geup" - how a rank is written on records and certificates. */
export function rankLabel(rank: Rank): string {
  return `${rank.belt}, ${rank.grade}`;
}

/** The rank immediately above `rank`, or null at the top of the ladder. */
export function nextRank(rank: Rank): Rank | null {
  return RANKS[rank.order + 1] ?? null;
}

// ---------------------------------------------------------------------------
// Belts - the unit a grading actually moves
// ---------------------------------------------------------------------------

// A grading promotes a member by *belt*. A single grading moves one belt
// colour, a double moves two, and the panel decides at marking time whether the
// candidate lands on the junior or senior grade of the new colour.
//
// A member already wearing a colour can also grade *within* it: a junior takes
// the senior grade and earns the white stripe, and a Dan holder takes the next
// Dan. Those keep the same belt, so the target belt equals the current one.

export type BeltId = "white" | "yellow" | "blue" | "brown" | "red" | "black";

export type Belt = {
  id: BeltId;
  order: number;
  /** "Yellow Belt", matching the club manual's belt system table. */
  name: string;
  /** Rank ids inside this belt, lowest grade first. */
  grades: string[];
  /** Suggested months a member holds this belt before grading out of it. */
  minMonthsBeforeNext: number;
  /** Dan grades are certified by Kukkiwon/NTF rather than by the club. */
  externallyCertified: boolean;
};

export const BELTS: readonly Belt[] = [
  { id: "white", order: 0, name: "White Belt", grades: ["10th-geup"], minMonthsBeforeNext: 3, externallyCertified: false },
  { id: "yellow", order: 1, name: "Yellow Belt", grades: ["8th-geup", "7th-geup"], minMonthsBeforeNext: 6, externallyCertified: false },
  { id: "blue", order: 2, name: "Blue Belt", grades: ["6th-geup", "5th-geup"], minMonthsBeforeNext: 8, externallyCertified: false },
  { id: "brown", order: 3, name: "Brown Belt", grades: ["4th-geup", "3rd-geup"], minMonthsBeforeNext: 8, externallyCertified: false },
  { id: "red", order: 4, name: "Red Belt", grades: ["2nd-geup", "1st-geup"], minMonthsBeforeNext: 12, externallyCertified: false },
  {
    id: "black",
    order: 5,
    name: "Black Belt",
    grades: [
      "1st-dan", "2nd-dan", "3rd-dan", "4th-dan",
      "5th-dan", "6th-dan", "7th-dan", "8th-dan", "9th-dan",
    ],
    minMonthsBeforeNext: 0,
    externallyCertified: true,
  },
] as const;

const BELTS_BY_ID = new Map(BELTS.map((b) => [b.id, b]));
const BELTS_BY_NAME = new Map(BELTS.map((b) => [b.name, b]));

export function beltById(id: string | null | undefined): Belt | null {
  return id ? BELTS_BY_ID.get(id as BeltId) ?? null : null;
}

/** The belt a rank belongs to. */
export function beltOf(rank: Rank): Belt {
  return BELTS_BY_NAME.get(rank.belt)!;
}

/** Every rank inside `belt`, lowest first. */
export function ranksIn(belt: Belt): Rank[] {
  return belt.grades.map((id) => rankById(id)!).filter(Boolean);
}

/**
 * The ranks a panel may award when promoting into `belt` from another colour,
 * lowest first. Dan grades are taken one at a time, so Black only offers 1st Dan.
 */
export function awardableRanks(belt: Belt): Rank[] {
  return belt.id === "black" ? ranksIn(belt).slice(0, 1) : ranksIn(belt);
}

/**
 * The ranks a coach or admin may award with a pass, lowest first: any geup above
 * the candidate's own, whichever belt they were entered for. Dan grades are
 * certified outside the club, so those still come one at a time, from Red.
 */
export function awardChoices(from: Rank): Rank[] {
  const belt = beltOf(from).id;
  const next = nextRank(from);
  if (belt === "black") return next ? [next] : [];
  return RANKS.filter(
    (rank) => rank.order > from.order && (!rank.externallyCertified || (belt === "red" && rank.id === "1st-dan"))
  );
}

/** The next grade up in the same colour: the senior stripe, or the next Dan. */
export function nextInBelt(rank: Rank): Rank | null {
  const next = nextRank(rank);
  return next?.belt === rank.belt ? next : null;
}

/**
 * Whether a rank is the junior or senior grade of its colour. A senior wears a
 * white stripe on the belt and a junior wears it plain. White Belt has a single
 * grade and Dan ranks are counted, so neither has a junior or senior.
 */
export function seniorityOf(rank: Rank): "junior" | "senior" | null {
  const grades = beltOf(rank).grades;
  if (grades.length !== 2) return null;
  return grades[1] === rank.id ? "senior" : "junior";
}

/** "Yellow Belt, 7th Geup (senior)" - a rank with its stripe spelled out. */
export function rankLabelWithStripe(rank: Rank): string {
  const seniority = seniorityOf(rank);
  return seniority ? `${rankLabel(rank)} (${seniority})` : rankLabel(rank);
}

/** What a candidate at `from` is testing for when entered for belt `to`. */
export function targetLabel(from: Rank, to: Belt): string {
  if (beltOf(from).id !== to.id) return to.name;
  const next = nextInBelt(from);
  if (!next) return to.name;
  return to.id === "black" ? next.grade : `Senior ${to.name} (white stripe)`;
}

/** Every Poomsae a candidate must show to move into a belt, in order. */
export function beltPoomsae(belt: Belt): string[] {
  return awardableRanks(belt)
    .map((r) => r.requiredPoomsae)
    .filter((p): p is string => p !== null);
}

/** The belt immediately above `belt`, or null at Black. */
export function nextBelt(belt: Belt): Belt | null {
  return BELTS[belt.order + 1] ?? null;
}

// ---------------------------------------------------------------------------
// Reading the rank off a member profile
// ---------------------------------------------------------------------------

// `memberProfiles.beltGrade` is free text - members type it themselves at
// registration and can edit it in settings. Grading has to start from whatever
// is there, so this parser is deliberately forgiving, and reports when it had
// to guess.

export type ResolvedRank = {
  rank: Rank;
  /**
   * True when the stored text did not pin down a rank and the ladder's entry
   * rank (or the lowest rank of a named belt) was assumed. The coach dashboard
   * flags these so the panel confirms the rank before examining.
   */
  inferred: boolean;
};

const DAN_PATTERN = /(\d+)\s*(?:st|nd|rd|th)?\s*dan|dan\s*(\d+)/;
const GEUP_PATTERN = /(\d+)\s*(?:st|nd|rd|th)?\s*(?:geup|gup|kup)|(?:geup|gup|kup)\s*(\d+)/;

/**
 * Turns a stored belt grade string into a rank.
 *
 * Recognises the grade outright ("Yellow Belt 8th Geup", "3rd Dan", "8 Kup").
 * Given only a belt colour it takes the *lowest* rank of that colour, so a bare
 * "Red Belt" resolves to 2nd Geup rather than the senior grade - under-reading
 * a rank costs a candidate one grading cycle, while over-reading it puts them
 * in front of a panel they are not ready for.
 */
export function resolveRank(beltGrade: string | null | undefined): ResolvedRank {
  const text = (beltGrade ?? "").trim().toLowerCase();

  if (!text || text === "unranked" || text === "none") {
    return { rank: ENTRY_RANK, inferred: true };
  }

  // Dan is checked first because a Black Belt entry never carries a Geup number.
  const dan = text.match(DAN_PATTERN);
  if (dan) {
    const level = Number(dan[1] ?? dan[2]);
    const match = RANKS.find((r) => r.grade.toLowerCase() === `${level}${ordinalSuffix(level)} dan`);
    if (match) return { rank: match, inferred: false };
  }

  // Geup is also spelled Kup or Gup depending on the romanisation.
  const geup = text.match(GEUP_PATTERN);
  if (geup) {
    const level = Number(geup[1] ?? geup[2]);
    const match = RANKS.find(
      (r) => r.grade.toLowerCase() === `${level}${ordinalSuffix(level)} geup`
    );
    if (match) return { rank: match, inferred: false };

    // A Geup the club's ladder does not use - 9th, say. Round down to the
    // nearest rung the club actually grades, for the same reason as above.
    const below = RANKS.filter((r) => r.grade.endsWith("Geup") && geupLevel(r) > level).pop();
    if (below) return { rank: below, inferred: true };
  }

  // Belt colour only: take the lowest rank wearing that belt.
  const belt = RANKS.find((r) => text.includes(r.belt.toLowerCase()));
  if (belt) {
    const lowest = RANKS.find((r) => r.belt === belt.belt)!;
    return { rank: lowest, inferred: true };
  }

  return { rank: ENTRY_RANK, inferred: true };
}

function geupLevel(rank: Rank): number {
  return Number(rank.grade.replace(/\D/g, ""));
}

function ordinalSuffix(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 13) return "th";
  if (n % 10 === 1) return "st";
  if (n % 10 === 2) return "nd";
  if (n % 10 === 3) return "rd";
  return "th";
}

// ---------------------------------------------------------------------------
// What the panel scores
// ---------------------------------------------------------------------------

// Names and order follow the club's Taekwondo Report Card.
export const GRADING_CRITERIA = [
  {
    id: "theory",
    label: "General Knowledge",
    ko: "Jisik",
    description: "Korean terminology, the five tenets, and Dojang etiquette.",
  },
  {
    id: "handTechniques",
    label: "Hand Techniques",
    ko: "Makki, Chigi, Jireugi",
    description: "Blocks, strikes and punches.",
  },
  {
    id: "kicks",
    label: "Kicks Techniques",
    ko: "Chagi",
    description: "Kicking techniques for the rank.",
  },
  {
    id: "stances",
    label: "Stances",
    ko: "Seogi",
    description: "Body position and balance.",
  },
  {
    id: "combinations",
    label: "Combinations",
    ko: "Poom",
    description: "Techniques performed in sequence.",
  },
  {
    id: "poomsae",
    label: "Forms/Patterns",
    ko: "Poomsae",
    description: "The forms required for the target rank, from memory.",
  },
  {
    id: "hoshinsul",
    label: "Attack-Defense",
    ko: "Ho Shin Sul",
    description: "Releases, joint locks and escapes against a live partner.",
  },
  {
    id: "kyorugi",
    label: "Free Sparring",
    ko: "Kyorugi",
    description: "Sparring at the level expected for the rank.",
  },
  {
    id: "kyukpa",
    label: "Power Breaking",
    ko: "Kyeokpa",
    description: "Board breaks with the techniques set for the rank.",
  },
] as const;

export type GradingCriterionId = (typeof GRADING_CRITERIA)[number]["id"];

export type CriterionScores = Partial<Record<GradingCriterionId, number | null>>;

/** Behaviour is assessed by club coaches, separately from technical examiner marks. */
export const BEHAVIOURAL_CRITERIA = [
  {
    id: "attendance",
    label: "Attendance & Punctuality",
    description: "Turning up to training, and on time.",
  },
  {
    id: "leadership",
    label: "Leadership & Responsibility",
    description: "Helping others and taking charge of duties given.",
  },
  {
    id: "courtesy",
    label: "Courtesy & Respect",
    description: "Respect for instructors, officials and fellow members.",
  },
  {
    id: "attitude",
    label: "Attitude & Discipline",
    description: "Effort, self-control and following instructions.",
  },
  {
    id: "conduct",
    label: "Conduct & Appearance",
    description: "Behaviour in the Dojang, clean Dobok and grooming.",
  },
] as const;

export type BehaviouralCriterionId = (typeof BEHAVIOURAL_CRITERIA)[number]["id"];
export type BehaviouralScores = Partial<Record<BehaviouralCriterionId, number | null>>;

/**
 * How the overall percentage is made up: the technical average of the whole
 * panel counts for 60%, and behaviour, marked by the chief examiner, for 40%.
 */
export const TECHNICAL_WEIGHT = 60;
export const BEHAVIOURAL_WEIGHT = 40;

/** Every criterion is marked out of this. */
export const MAX_CRITERION_SCORE = 10;

/** Tests the panel may leave out for a candidate who is not yet taught them. */
export const OPTIONAL_CRITERIA: readonly GradingCriterionId[] = ["hoshinsul", "kyorugi", "kyukpa"];

/** Criteria left out by default. White belts have not learnt these two yet. */
export function defaultNotExamined(from: Rank): GradingCriterionId[] {
  return beltOf(from).id === "white" ? ["hoshinsul", "kyukpa"] : [];
}

/** The technical criteria examined, in report card order. */
export function criteriaFor(notExamined: readonly string[] = []) {
  return GRADING_CRITERIA.filter((c) => !notExamined.includes(c.id));
}

// ---------------------------------------------------------------------------
// Turning marks into a result
// ---------------------------------------------------------------------------

export type PerformanceBand = "excellent" | "good" | "fair" | "fail";

/**
 * The four boxes on the report card, by overall percentage. Anything from
 * `fair` up is a pass.
 */
export const PERFORMANCE_BANDS: readonly { id: PerformanceBand; label: string; min: number }[] = [
  { id: "excellent", label: "Excellent", min: 80 },
  { id: "good", label: "Good", min: 65 },
  { id: "fair", label: "Fair", min: 50 },
  { id: "fail", label: "Fail", min: 0 },
];

export const PASS_PERCENTAGE = PERFORMANCE_BANDS[2].min;

export function bandFor(percentage: number): PerformanceBand {
  return PERFORMANCE_BANDS.find((band) => percentage >= band.min)!.id;
}

export function bandLabel(band: PerformanceBand): string {
  return PERFORMANCE_BANDS.find((b) => b.id === band)!.label;
}

/** How a band is stored in the `grading_outcome` column. */
export function outcomeForBand(band: PerformanceBand): "distinction" | "pass" | "fail" {
  if (band === "excellent") return "distinction";
  return band === "fail" ? "fail" : "pass";
}

/** What the coach or admin decided for themselves, whatever the marks say. */
export type Decision = "pass" | "fail";

/** The result that stands: the decision if one was made, otherwise the marks. */
export function decideOutcome(
  band: PerformanceBand,
  decision: Decision | null
): "distinction" | "pass" | "trial_pass" | "fail" {
  if (decision === "fail") return "fail";
  if (decision === "pass" && band === "fail") return "trial_pass";
  return outcomeForBand(band);
}

/** True when the decision goes against the marks, which needs a remark. */
export function decisionDiffers(band: PerformanceBand | null, decision: Decision | null): boolean {
  return band !== null && decision !== null && (decision === "pass") === (band === "fail");
}

export type ResultLine = {
  id: string;
  /** The club panel's mark. */
  score: number | null;
  /** The average of the club's mark and every external examiner's. */
  aggregate: number | null;
  notExamined?: boolean;
};

export type SectionTotal = { score: number; aggregate: number; max: number };

export type GradingResult = {
  technical: ResultLine[];
  behavioural: ResultLine[];
  technicalTotal: SectionTotal;
  behaviouralTotal: SectionTotal;
  /** Labels of every mark still missing. The result is null until this is empty. */
  missing: string[];
  percentage: number | null;
  band: PerformanceBand | null;
};

const round = (value: number, places: number) => {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

/**
 * Works out a candidate's result. Every examined line is marked out of 10. For
 * technical lines the club's mark and each external examiner's count equally.
 * Behaviour works the same way: `behaviouralScores` is the head coach's (or the
 * club's single set when no head coach is appointed) and `coachBehaviour` holds
 * every other coach's, and the aggregate is their average. Technical counts for
 * 60% of the result and behaviour for 40%.
 */
export function computeResult(input: {
  scores: CriterionScores;
  behaviouralScores: BehaviouralScores;
  notExamined?: readonly string[];
  examinerScores?: readonly CriterionScores[];
  coachBehaviour?: readonly BehaviouralScores[];
}): GradingResult {
  const notExamined = input.notExamined ?? [];
  const missing: string[] = [];

  const technical = GRADING_CRITERIA.map((criterion): ResultLine => {
    if (notExamined.includes(criterion.id)) {
      return { id: criterion.id, score: null, aggregate: null, notExamined: true };
    }
    const score = input.scores[criterion.id] ?? null;
    if (score === null) missing.push(criterion.label);
    const marks = [score, ...(input.examinerScores ?? []).map((s) => s[criterion.id] ?? null)]
      .filter((mark): mark is number => mark !== null);
    const aggregate =
      score === null ? null : round(marks.reduce((a, b) => a + b, 0) / marks.length, 1);
    return { id: criterion.id, score, aggregate };
  });

  const behavioural = BEHAVIOURAL_CRITERIA.map((criterion): ResultLine => {
    const score = input.behaviouralScores[criterion.id] ?? null;
    if (score === null) missing.push(criterion.label);
    const marks = [score, ...(input.coachBehaviour ?? []).map((s) => s[criterion.id] ?? null)]
      .filter((mark): mark is number => mark !== null);
    const aggregate =
      score === null ? null : round(marks.reduce((a, b) => a + b, 0) / marks.length, 1);
    return { id: criterion.id, score, aggregate };
  });

  const total = (lines: ResultLine[]): SectionTotal => ({
    score: lines.reduce((sum, line) => sum + (line.score ?? 0), 0),
    aggregate: round(lines.reduce((sum, line) => sum + (line.aggregate ?? 0), 0), 1),
    max: lines.filter((line) => !line.notExamined).length * MAX_CRITERION_SCORE,
  });
  const technicalTotal = total(technical);
  const behaviouralTotal = total(behavioural);

  const percentage = missing.length
    ? null
    : round(
        (technicalTotal.max > 0 ? (technicalTotal.aggregate / technicalTotal.max) * TECHNICAL_WEIGHT : 0) +
          (behaviouralTotal.max > 0 ? (behaviouralTotal.aggregate / behaviouralTotal.max) * BEHAVIOURAL_WEIGHT : 0),
        2
      );

  return {
    technical,
    behavioural,
    technicalTotal,
    behaviouralTotal,
    missing,
    percentage,
    band: percentage === null ? null : bandFor(percentage),
  };
}

/** The mark out of 10 a member's real attendance suggests, for the coach to confirm. */
export function suggestedAttendanceMark(attendancePct: number | null): number | null {
  return attendancePct === null ? null : Math.round(attendancePct / 10);
}

// ---------------------------------------------------------------------------
// Promotions, single and double
// ---------------------------------------------------------------------------

// A grading moves a member by belt. A single takes the next belt colour; a
// double takes two, skipping a colour outright. A double is not the same test
// twice: the candidate performs every form across both belts.

/** The most belts a single grading may cover. */
export const MAX_PROMOTION_STEPS = 2;

export type Promotion = {
  /** The candidate's rank going in, which fixes their belt and time-in-grade. */
  from: Rank;
  /** The belt being graded to. The geup inside it is awarded at marking. */
  to: Belt;
  /** Belts covered: 0 for a stripe or the next Dan, 1 for a new colour, 2 for a double. */
  steps: number;
  isDouble: boolean;
  /** Every form across the belts covered. */
  requiredPoomsae: string[];
  /** The grades this entry is for, lowest first. The panel may award another: see `awardChoices`. */
  awardable: Rank[];
  /** Combined time-in-grade for every belt covered. */
  minMonthsRequired: number;
};

/**
 * Describes a promotion from `from` into belt `to`, including the forms a
 * double grading covers. Throws when the jump is not permitted - callers
 * pick targets from `promotionTargets`, which only offers permitted ones.
 */
export function buildPromotion(from: Rank, to: Belt): Promotion {
  const fromBelt = beltOf(from);
  const steps = to.order - fromBelt.order;

  if (steps === 0) {
    const next = nextInBelt(from);
    if (!next) throw new Error("There is no higher grade within this belt");
    return {
      from,
      to,
      steps,
      isDouble: false,
      requiredPoomsae: next.requiredPoomsae ? [next.requiredPoomsae] : [],
      awardable: [next],
      minMonthsRequired: from.minMonthsBeforeNext,
    };
  }
  if (steps < 0) {
    throw new Error("A promotion must target a grade above the candidate's current one");
  }
  if (steps > MAX_PROMOTION_STEPS) {
    throw new Error(`A grading may cover at most ${MAX_PROMOTION_STEPS} belts`);
  }

  // A senior has already served the junior half of the colour's time.
  const monthsInCurrentBelt =
    seniorityOf(from) === "senior" ? from.minMonthsBeforeNext : fromBelt.minMonthsBeforeNext;

  return {
    from,
    to,
    steps,
    isDouble: steps > 1,
    requiredPoomsae: BELTS.slice(fromBelt.order + 1, to.order + 1).flatMap(beltPoomsae),
    awardable: awardableRanks(to),
    // Time-in-grade accumulates across every belt skipped: a candidate cannot
    // shortcut two belts' worth of mat time by taking them in one sitting.
    minMonthsRequired: BELTS.slice(fromBelt.order + 1, to.order).reduce(
      (sum, b) => sum + b.minMonthsBeforeNext,
      monthsInCurrentBelt
    ),
  };
}

/**
 * Whether belt `to` may be graded to from rank `from` in one sitting.
 *
 * Double grading stops at Black Belt: Dan grades are certified individually by
 * Kukkiwon/NTF, and no club panel can skip a colour belt on their behalf.
 */
export function canPromoteTo(from: Rank, to: Belt): boolean {
  const steps = to.order - beltOf(from).order;
  if (steps === 0) return nextInBelt(from) !== null;
  if (steps < 0 || steps > MAX_PROMOTION_STEPS) return false;
  if (steps > 1 && to.id === "black") return false;
  return true;
}

/**
 * The belts a member at `from` may be entered for, nearest first: their own
 * belt when a higher grade in it is still open (the senior stripe or the next
 * Dan), then the next colour, then the double. Red only leads on to Black.
 */
export function promotionTargets(from: Rank): Belt[] {
  const fromBelt = beltOf(from);
  return BELTS.slice(fromBelt.order, fromBelt.order + 1 + MAX_PROMOTION_STEPS).filter((to) =>
    canPromoteTo(from, to)
  );
}

// ---------------------------------------------------------------------------
// Who may be entered for a grading
// ---------------------------------------------------------------------------

export type EligibilityBlockerCode =
  | "top_of_ladder"
  | "target_not_permitted"
  | "inactive"
  | "no_attendance_data"
  | "attendance_below_threshold"
  | "double_attendance"
  | "outstanding_dues"
  | "time_in_grade";

export type EligibilityBlocker = { code: EligibilityBlockerCode; message: string };

export type EligibilityInput = {
  currentRank: Rank;
  /**
   * The belt being graded to. Defaults to the nearest target; pass the belt two
   * up to check a double grading.
   */
  target?: Belt;
  status: "active" | "inactive";
  /**
   * Sessions that count toward this member's record; 0 means nothing to judge
   * on. Sessions before they joined and sessions inside approved leave are
   * already excluded - see `@/lib/attendance`.
   */
  sessionsRecorded: number;
  /** Attendance percentage over the counting sessions, or null when there are none. */
  attendancePct: number | null;
  /** Day the member's attendance began counting, "YYYY-MM-DD", when known. */
  attendanceCountsFrom?: string;
  /** How many dues charges are still unpaid. Grading fees are checked separately. */
  outstandingDues: number;
  /** When the member reached their current rank; falls back to `joinedAt`. */
  rankAttainedAt: Date | string | null;
  joinedAt: Date | string;
  /** The grading date being tested against. Defaults to now. */
  asOf?: Date;
};

export type EligibilityResult = {
  promotion: Promotion | null;
  eligible: boolean;
  blockers: EligibilityBlocker[];
  monthsAtRank: number;
};

/**
 * Checks a member against the club's entry requirements.
 *
 * Returns everything unmet so coaches see the full picture. A member who does
 * not meet them can only be entered with a written reason, kept on the record.
 */
export function checkEligibility(input: EligibilityInput): EligibilityResult {
  const asOf = input.asOf ?? new Date();
  const attainedAt = input.rankAttainedAt ?? input.joinedAt;
  const monthsAtRank = monthsBetween(new Date(attainedAt), asOf);
  const target = input.target ?? promotionTargets(input.currentRank)[0];

  if (!target) {
    return {
      promotion: null,
      eligible: false,
      monthsAtRank,
      blockers: [
        {
          code: "top_of_ladder",
          message: `${rankLabel(input.currentRank)} is the highest rank on the club ladder.`,
        },
      ],
    };
  }

  if (!canPromoteTo(input.currentRank, target)) {
    return {
      promotion: null,
      eligible: false,
      monthsAtRank,
      blockers: [
        {
          code: "target_not_permitted",
          message:
            target.id === "black" && target.order - beltOf(input.currentRank).order > 1
              ? `${target.name} cannot be double graded: Dan ranks are certified individually by Kukkiwon/NTF.`
              : `${target.name} is not a permitted target from ${rankLabel(input.currentRank)}.`,
        },
      ],
    };
  }

  const promotion = buildPromotion(input.currentRank, target);
  const blockers: EligibilityBlocker[] = [];

  if (input.status !== "active") {
    blockers.push({ code: "inactive", message: "Membership is not active." });
  }

  if (input.sessionsRecorded === 0) {
    blockers.push({
      code: "no_attendance_data",
      // Distinguishes "we have no record" from "their record is poor". A member
      // who joined last week has no record through no fault of their own, and
      // the message should not read like an accusation.
      message: input.attendanceCountsFrom
        ? `No sessions have been marked for this member since they joined on ${input.attendanceCountsFrom}, so the training requirement cannot be verified yet.`
        : "No attendance has been marked for this member, so the training requirement cannot be verified.",
    });
  } else {
    const pct = input.attendancePct ?? 0;
    if (pct < ATTENDANCE_THRESHOLDS.promotionalGrading) {
      blockers.push({
        code: "attendance_below_threshold",
        message: `Attendance is ${pct}% over ${input.sessionsRecorded} counting session${input.sessionsRecorded === 1 ? "" : "s"}, below the ${ATTENDANCE_THRESHOLDS.promotionalGrading}% required for promotional grading.`,
      });
    } else if (promotion.isDouble && pct < ATTENDANCE_THRESHOLDS.varsityRosterPool) {
      // Skipping a rank is a reward for being ahead of the syllabus, and the
      // only objective evidence of that is mat time. The club already defines
      // a higher band for its varsity pool; a double grading uses the same one.
      blockers.push({
        code: "double_attendance",
        message: `A double grading requires ${ATTENDANCE_THRESHOLDS.varsityRosterPool}% attendance; this member is at ${pct}%.`,
      });
    }
  }

  if (input.outstandingDues > 0) {
    blockers.push({
      code: "outstanding_dues",
      message:
        input.outstandingDues === 1
          ? "One dues charge is still outstanding."
          : `${input.outstandingDues} dues charges are still outstanding.`,
    });
  }

  if (monthsAtRank < promotion.minMonthsRequired) {
    blockers.push({
      code: "time_in_grade",
      message: promotion.isDouble
        ? `A double grading to ${target.name} needs ${promotion.minMonthsRequired} months at ${rankLabel(input.currentRank)} (both belts' time-in-grade); ${monthsAtRank} have been served.`
        : `${monthsAtRank} of the ${promotion.minMonthsRequired} months required at ${rankLabel(input.currentRank)} have been served.`,
    });
  }

  return { promotion, eligible: blockers.length === 0, blockers, monthsAtRank };
}

export type GradingOption = {
  target: Belt;
  promotion: Promotion;
  isDouble: boolean;
  eligible: boolean;
  blockers: EligibilityBlocker[];
};

/**
 * Every promotion a member could be entered for, with its verdict - the single
 * step and, where permitted, the double. The coach dashboard renders these side
 * by side so the panel can see what a double would require before choosing it.
 */
export function gradingOptions(input: Omit<EligibilityInput, "target">): GradingOption[] {
  return promotionTargets(input.currentRank).flatMap((target) => {
    const result = checkEligibility({ ...input, target });
    if (!result.promotion) return [];
    return [
      {
        target,
        promotion: result.promotion,
        isDouble: result.promotion.isDouble,
        eligible: result.eligible,
        blockers: result.blockers,
      },
    ];
  });
}

/** Whole months from `from` to `to`, never negative. */
export function monthsBetween(from: Date, to: Date): number {
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) months -= 1;
  return Math.max(0, months);
}

// ---------------------------------------------------------------------------
// The grading window
// ---------------------------------------------------------------------------

// Grading is not a standing feature - the club runs it in periods. A coach
// opens a window as a grading approaches, and it closes on its own at the end
// date so nobody has to remember to switch it off. While no window is open the
// grading system is dormant: members see their history but nothing live, and
// coaches cannot open new grading activity.
//
// The window gates *starting* things (declaring a grading, entering
// candidates). It deliberately does not gate marking or publishing a grading
// that already exists, or a window expiring the day after a test would strand
// the panel's results.

/** Default length of a grading window when a coach does not set an end date. */
export const DEFAULT_WINDOW_DAYS = 21;

/** Days remaining at which the dashboard starts warning that time is short. */
export const WINDOW_CLOSING_SOON_DAYS = 7;

export type GradingWindowRecord = {
  opensAt: string;
  closesAt: string;
  /** Set when a coach closed the window early; overrides the dates. */
  closedAt: Date | string | null;
};

export type GradingWindowPhase = "none" | "upcoming" | "open" | "closed";

export type GradingWindowState = {
  phase: GradingWindowPhase;
  /** The one thing callers usually want: may grading activity start today? */
  open: boolean;
  opensAt: string | null;
  closesAt: string | null;
  /** Days until the window opens, when `phase` is "upcoming". */
  daysUntilOpen: number | null;
  /** Days left including today, when `phase` is "open". */
  daysRemaining: number | null;
  closingSoon: boolean;
  /** True when the window ran out on its own rather than being closed early. */
  expired: boolean;
  label: string;
};

/**
 * Works out where `window` stands as at `now`. Pass the most recent window;
 * null means the club has never run one.
 */
export function gradingWindowState(
  window: GradingWindowRecord | null,
  now: Date = new Date()
): GradingWindowState {
  const base = {
    opensAt: window?.opensAt ?? null,
    closesAt: window?.closesAt ?? null,
    daysUntilOpen: null,
    daysRemaining: null,
    closingSoon: false,
    expired: false,
  };

  if (!window) {
    return {
      ...base,
      phase: "none",
      open: false,
      label: "Grading is closed. No grading period has been opened.",
    };
  }

  const today = dayNumber(now);
  const opens = dayNumber(window.opensAt);
  const closes = dayNumber(window.closesAt);

  if (window.closedAt) {
    return {
      ...base,
      phase: "closed",
      open: false,
      label: "Grading is closed. The last grading period was closed early.",
    };
  }

  if (today < opens) {
    return {
      ...base,
      phase: "upcoming",
      open: false,
      daysUntilOpen: opens - today,
      label: `Grading opens on ${window.opensAt}.`,
    };
  }

  if (today > closes) {
    return {
      ...base,
      phase: "closed",
      open: false,
      expired: true,
      label: `Grading is closed. The last grading period ended on ${window.closesAt}.`,
    };
  }

  const daysRemaining = closes - today + 1;
  return {
    ...base,
    phase: "open",
    open: true,
    daysRemaining,
    closingSoon: daysRemaining <= WINDOW_CLOSING_SOON_DAYS,
    label:
      daysRemaining === 1
        ? `Grading is open. The period closes today (${window.closesAt}).`
        : `Grading is open until ${window.closesAt}, ${daysRemaining} days from now.`,
  };
}

// Date helpers live in `@/lib/dates` so the attendance rules can share them
// without depending on grading. Re-exported here because callers already import
// them from this module.
export { toDateInput, addDays } from "@/lib/dates";

// ---------------------------------------------------------------------------
// Display helpers shared by the coach and member dashboards
// ---------------------------------------------------------------------------

export const GRADING_STATUS_LABELS: Record<string, string> = {
  scheduled: "Scheduled",
  in_progress: "Marking",
  submitted: "Awaiting approval",
  published: "Published",
  cancelled: "Cancelled",
};

export const GRADING_STATUS_STYLES: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-700",
  in_progress: "bg-yellow-100 text-yellow-700",
  submitted: "bg-amber-100 text-amber-800",
  published: "bg-green-100 text-green-800",
  cancelled: "bg-zinc-100 text-zinc-500",
};

export const OUTCOME_LABELS: Record<string, string> = {
  pending: "Not yet marked",
  distinction: "Passed: Excellent",
  pass: "Passed",
  trial_pass: "Passed on trial",
  fail: "Not promoted",
  absent: "Absent",
  withdrawn: "Withdrawn",
};

export const OUTCOME_STYLES: Record<string, string> = {
  pending: "bg-zinc-100 text-zinc-600",
  distinction: "bg-green-100 text-green-800",
  pass: "bg-blue-100 text-blue-700",
  trial_pass: "bg-amber-100 text-amber-800",
  fail: "bg-red-100 text-red-700",
  absent: "bg-yellow-100 text-yellow-700",
  withdrawn: "bg-zinc-100 text-zinc-500",
};

/** Outcomes that promote the candidate when the grading is published. */
export function isPromoting(outcome: string): boolean {
  return outcome === "pass" || outcome === "distinction" || outcome === "trial_pass";
}

/** The status shown to staff: a grading sent for approval is still `in_progress` underneath. */
export function gradingStage(status: string, submittedAt: Date | string | null): string {
  return submittedAt && status === "in_progress" ? "submitted" : status;
}
