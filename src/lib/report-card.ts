// The club's Taekwondo Report Card, as data. Pure: the member page, the PDF and
// the publishing action all read the same sheet.

import {
  beltById,
  computeResult,
  isPromoting,
  rankById,
  rankLabelWithStripe,
  seniorityOf,
  targetLabel,
  type BehaviouralScores,
  type CriterionScores,
  type PerformanceBand,
  type ResultLine,
  type SectionTotal,
} from "@/lib/grading";

export type ReportSheet = {
  name: string;
  /** Age on the grading date. */
  age: number | null;
  presentRank: string;
  rankAttempting: string;
  technical: ResultLine[];
  behavioural: ResultLine[];
  /** Null on old records with marks missing: a part total would mislead. */
  technicalTotal: SectionTotal | null;
  behaviouralTotal: SectionTotal | null;
  percentage: number | null;
  band: PerformanceBand | null;
  promoted: boolean;
  /** Passed by decision although the marks fell short. Missing on older cards. */
  trial?: boolean;
  /** Passed on marks, but the coach or admin decided against it. */
  withheld: boolean;
  awardedRankId: string | null;
  remarks: string | null;
  chiefExaminer: string | null;
  gradingTitle: string;
  gradingDate: string;
};

type ScoreColumns = {
  scoreTheory: number | null;
  scoreHandTechniques: number | null;
  scoreKicks: number | null;
  scoreStances: number | null;
  scoreCombinations: number | null;
  scorePoomsae: number | null;
  scoreHoshinsul: number | null;
  scoreKyorugi: number | null;
  scoreKyukpa: number | null;
};

type BehaviourColumns = {
  scoreAttendance: number | null;
  scoreLeadership: number | null;
  scoreCourtesy: number | null;
  scoreAttitude: number | null;
  scoreConduct: number | null;
};

export function technicalScores(row: ScoreColumns): Required<CriterionScores> {
  return {
    theory: row.scoreTheory,
    handTechniques: row.scoreHandTechniques,
    kicks: row.scoreKicks,
    stances: row.scoreStances,
    combinations: row.scoreCombinations,
    poomsae: row.scorePoomsae,
    hoshinsul: row.scoreHoshinsul,
    kyorugi: row.scoreKyorugi,
    kyukpa: row.scoreKyukpa,
  };
}

export function technicalColumns(scores: CriterionScores): ScoreColumns {
  return {
    scoreTheory: scores.theory ?? null,
    scoreHandTechniques: scores.handTechniques ?? null,
    scoreKicks: scores.kicks ?? null,
    scoreStances: scores.stances ?? null,
    scoreCombinations: scores.combinations ?? null,
    scorePoomsae: scores.poomsae ?? null,
    scoreHoshinsul: scores.hoshinsul ?? null,
    scoreKyorugi: scores.kyorugi ?? null,
    scoreKyukpa: scores.kyukpa ?? null,
  };
}

export function behaviouralScores(row: BehaviourColumns): Required<BehaviouralScores> {
  return {
    attendance: row.scoreAttendance,
    leadership: row.scoreLeadership,
    courtesy: row.scoreCourtesy,
    attitude: row.scoreAttitude,
    conduct: row.scoreConduct,
  };
}

const NO_BEHAVIOUR: Required<BehaviouralScores> = {
  attendance: null,
  leadership: null,
  courtesy: null,
  attitude: null,
  conduct: null,
};

/**
 * Which behaviour marks count. With a head coach appointed, behaviour is the
 * head coach's marks (nothing until they mark) averaged with every other
 * coach's. Without one, it is the club's single set on the candidate row.
 */
export function resolveBehaviour(input: {
  headCoachId: string | null;
  own: BehaviourColumns;
  marks: (BehaviourColumns & { coachId: string })[];
}): { head: Required<BehaviouralScores>; others: Required<BehaviouralScores>[] } {
  if (!input.headCoachId) return { head: behaviouralScores(input.own), others: [] };
  const head = input.marks.find((mark) => mark.coachId === input.headCoachId);
  return {
    head: head ? behaviouralScores(head) : NO_BEHAVIOUR,
    others: input.marks.filter((mark) => mark.coachId !== input.headCoachId).map(behaviouralScores),
  };
}

export function behaviouralColumns(scores: BehaviouralScores): BehaviourColumns {
  return {
    scoreAttendance: scores.attendance ?? null,
    scoreLeadership: scores.leadership ?? null,
    scoreCourtesy: scores.courtesy ?? null,
    scoreAttitude: scores.attitude ?? null,
    scoreConduct: scores.conduct ?? null,
  };
}

export type SheetInput = ScoreColumns &
  BehaviourColumns & {
    /** The head coach's behaviour marks, when not the row's own. */
    behaviour?: BehaviouralScores;
    /** Every other coach's behaviour marks, averaged in. */
    coachBehaviour?: BehaviouralScores[];
    name: string;
    age: number | null;
    fromRank: string;
    toBelt: string;
    awardedRank: string | null;
    outcome: string;
    notExamined: string[];
    examinerNotes: string | null;
    examinerScores: CriterionScores[];
    chiefExaminer: string | null;
    gradingTitle: string;
    gradingDate: string;
  };

export function buildReportSheet(input: SheetInput): ReportSheet {
  const from = rankById(input.fromRank);
  const to = beltById(input.toBelt);
  const result = computeResult({
    scores: technicalScores(input),
    behaviouralScores: input.behaviour ?? behaviouralScores(input),
    coachBehaviour: input.coachBehaviour,
    notExamined: input.notExamined,
    examinerScores: input.examinerScores,
  });
  const complete = result.percentage !== null;
  const promoted = isPromoting(input.outcome);
  return {
    name: input.name,
    age: input.age,
    presentRank: from ? rankLabelWithStripe(from) : input.fromRank,
    rankAttempting: from && to ? targetLabel(from, to) : input.toBelt,
    technical: result.technical,
    behavioural: result.behavioural,
    technicalTotal: complete ? result.technicalTotal : null,
    behaviouralTotal: complete ? result.behaviouralTotal : null,
    percentage: result.percentage,
    // A result decided before marks were totalled keeps the decision it was given.
    band: input.outcome === "fail" ? "fail" : result.band === "fail" ? null : result.band,
    promoted,
    trial: input.outcome === "trial_pass",
    withheld: input.outcome === "fail" && result.band !== null && result.band !== "fail",
    awardedRankId: promoted ? input.awardedRank : null,
    remarks: input.examinerNotes,
    chiefExaminer: input.chiefExaminer,
    gradingTitle: input.gradingTitle,
    gradingDate: input.gradingDate,
  };
}

/** Fills the two blanks in "GRADED RANK: ___ KEUP/DAN (i.e., ___ BELT)". */
export function gradedRankParts(sheet: ReportSheet): { grade: string; belt: string } {
  const rank = rankById(sheet.awardedRankId);
  if (!rank) return { grade: "-", belt: "Not promoted" };
  const seniority = seniorityOf(rank);
  const colour = rank.belt.replace(/ Belt$/, "");
  return {
    grade: rank.grade.replace("Geup", "Keup"),
    belt: seniority ? `${seniority === "senior" ? "Senior" : "Junior"} ${colour}` : colour,
  };
}

/** "2026-12-25" as "25 Dec 2026". */
export function sheetDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export const formatMark = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);
