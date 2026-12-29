import evalsJson from "@/generated/evals.json";

export interface GeneratedEvalTaskSummary {
  id: string;
  title: string;
  prompt: string;
  checksCount: number;
}

export interface GeneratedTrajectoryResult {
  taskId: string;
  mode: "baseline" | "skill";
  passedChecks: number;
  totalChecks: number;
  score: number;
  passed: boolean;
  failedCheckIds: string[];
  latencyMs?: number;
}

export interface GeneratedEvalSuiteSummary {
  slug: string;
  category: string;
  title: string;
  description: string;
  skillPath: string;
  taskCount: number;
  baselinePassRate: number;
  skillPassRate: number;
  liftPercentagePoints: number;
  baselineAvgScore: number;
  skillAvgScore: number;
  lastRunAt: string;
  mode: "offline-replay" | "live-llm";
  provider?: string;
  model?: string;
  tasks: GeneratedEvalTaskSummary[];
  results: GeneratedTrajectoryResult[];
}

export interface GeneratedTriggerResult {
  id: string;
  prompt: string;
  expectedSlugs: string[];
  matchedSlugs: string[];
  matched: boolean;
  falsePositives: string[];
}

export interface GeneratedTriggerEvalSummary {
  totalCases: number;
  precisionPct: number;
  recallPct: number;
  exactPassRatePct: number;
  results: GeneratedTriggerResult[];
}

export interface GeneratedEvalsIndex {
  generatedAt: string;
  suiteCount: number;
  totalTasks: number;
  avgBaselinePassRate: number;
  avgSkillPassRate: number;
  avgLiftPercentagePoints: number;
  triggerEval?: GeneratedTriggerEvalSummary;
  suites: GeneratedEvalSuiteSummary[];
}

const EVALS_INDEX = evalsJson as GeneratedEvalsIndex;

export function getEvalsIndex(): GeneratedEvalsIndex {
  return EVALS_INDEX;
}

export function getEvalSuiteBySlug(
  slug: string
): GeneratedEvalSuiteSummary | undefined {
  return EVALS_INDEX.suites.find((suite) => suite.slug === slug);
}
