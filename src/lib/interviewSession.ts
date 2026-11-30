import type { ResumeAnalysis } from "@/components/interview/ResumeUpload";

export interface InterviewConfig {
  role: string;
  interviewType: string;
  difficulty: string;
  duration: string;
}

export interface InterviewValidationErrors {
  role?: string;
  interviewType?: string;
  difficulty?: string;
  duration?: string;
}

export interface StoredInterviewMessage {
  id: string;
  role: "interviewer" | "candidate";
  content: string;
  timestamp: string;
}

export interface StoredLocalInterview {
  id: string;
  interview_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number | null;
  resume_analysis: ResumeAnalysis & {
    role: string;
    difficulty: string;
    durationMinutes: number;
  };
  gaze_events: Array<Record<string, unknown>>;
  behavior_flags: {
    tabSwitchCount: number;
    totalHiddenTime: number;
    gazeDeviationCount: number;
    multipleFacesDetected: boolean;
    eyesClosedEvents: number;
    lookingAwayEvents: number;
    suspiciousExpressions: number;
  };
  messages: StoredInterviewMessage[];
}

export const INTERVIEW_TYPE_OPTIONS = [
  { value: "technical", label: "Technical (Coding & Problem Solving)" },
  { value: "behavioral", label: "Behavioral (Communication & Leadership)" },
  { value: "aiml", label: "AI / ML Engineering" },
  { value: "system-design", label: "System Design & Architecture" },
] as const;

export const DIFFICULTY_OPTIONS = [
  { value: "beginner", label: "Entry / Junior" },
  { value: "intermediate", label: "Mid-Level / Intermediate" },
  { value: "senior", label: "Senior / Lead" },
] as const;

export const DURATION_OPTIONS = [
  { value: "10", label: "10 minutes (4 questions)", questionCount: 4 },
  { value: "15", label: "15 minutes (6 questions)", questionCount: 6 },
  { value: "30", label: "30 minutes (8 questions)", questionCount: 8 },
  { value: "45", label: "45 minutes (10 questions)", questionCount: 10 },
] as const;

const LOCAL_INTERVIEWS_KEY = "humantalk_local_interviews";

export function isLocalInterviewId(id: string | null | undefined): boolean {
  return Boolean(id && id.startsWith("local-"));
}

export function validateInterviewConfig(
  config: InterviewConfig
): { valid: boolean; errors: InterviewValidationErrors } {
  const errors: InterviewValidationErrors = {};

  if (!config.role.trim()) {
    errors.role = "Please enter the target role you are interviewing for.";
  } else if (config.role.trim().length < 2) {
    errors.role = "Target role must be at least 2 characters.";
  }

  if (!config.interviewType) {
    errors.interviewType = "Please select an interview type.";
  }

  if (!config.difficulty) {
    errors.difficulty = "Please select a difficulty level.";
  }

  if (!config.duration) {
    errors.duration = "Please select an interview duration.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildTailoredQuestions(
  config: InterviewConfig,
  analysis?: ResumeAnalysis | null
): string[] {
  const role = config.role.trim() || "this role";
  const difficultyLabel =
    config.difficulty === "senior"
      ? "senior-level"
      : config.difficulty === "beginner"
      ? "foundational"
      : "intermediate";
  const targetCount =
    DURATION_OPTIONS.find((d) => d.value === config.duration)?.questionCount ?? 6;

  if (analysis?.dynamicQuestions && analysis.dynamicQuestions.length > 0) {
    const base = [...analysis.dynamicQuestions];
    if (base.length >= targetCount) {
      return base.slice(0, targetCount);
    }
    const extra = getQuestionBank(role, config.interviewType, difficultyLabel);
    for (const q of extra) {
      if (base.length >= targetCount) break;
      if (!base.includes(q)) base.push(q);
    }
    return base;
  }

  return getQuestionBank(role, config.interviewType, difficultyLabel).slice(
    0,
    targetCount
  );
}

function getQuestionBank(
  role: string,
  interviewType: string,
  difficultyLabel: string
): string[] {
  const intro = `Tell me about yourself and what draws you to the ${role} role.`;
  const closing = `Do you have any questions for me about the ${role} position or the team?`;

  const byType: Record<string, string[]> = {
    technical: [
      intro,
      `What ${difficultyLabel} technical project are you most proud of, and what architecture decisions did you make?`,
      `Walk me through how you debug a difficult production issue in a ${role} stack.`,
      `How do you balance code quality, testing, and delivery speed under tight deadlines?`,
      `Describe a time you optimized performance or resolved a bottleneck in an application.`,
      `How do you approach code reviews and technical trade-offs with teammates?`,
      `Explain a complex technical concept from your recent work in simple terms.`,
      `What tools or testing strategies do you rely on to keep production releases safe?`,
      `Tell me about a time a technical decision didn't go as planned and what you learned.`,
      closing,
    ],
    behavioral: [
      intro,
      `Describe a challenging situation with a teammate or stakeholder and how you resolved it.`,
      `Tell me about a time you had to lead or take ownership without formal authority.`,
      `How do you prioritize competing deadlines when everything feels urgent?`,
      `Share an example of constructive feedback you received and how you applied it.`,
      `Describe a time you had to adapt quickly to a major change in project scope.`,
      `Tell me about a mistake you made at work or in a project and how you handled it.`,
      `How do you keep yourself and others motivated during long or ambiguous projects?`,
      `What kind of team environment brings out your best work as a ${role}?`,
      closing,
    ],
    aiml: [
      intro,
      `Walk me through an end-to-end machine learning or AI project you built, from data prep to evaluation.`,
      `At a ${difficultyLabel} level, how do you detect and mitigate overfitting or data leakage?`,
      `How do you choose evaluation metrics when classes are imbalanced or business costs vary?`,
      `Explain how you would monitor model drift and latency once a model is deployed to production.`,
      `How do you evaluate LLM or RAG outputs for hallucination, relevance, and safety?`,
      `Describe a trade-off between model accuracy, inference latency, and compute cost.`,
      `How do you handle noisy, missing, or biased training data?`,
      `What recent advancement in AI/ML excites you most for a ${role}, and why?`,
      closing,
    ],
    "system-design": [
      intro,
      `At a ${difficultyLabel} level, how would you design a scalable backend and frontend for a real-time interview platform?`,
      `How do you decide between SQL and NoSQL storage, and when would you introduce caching?`,
      `Walk me through how you prevent single points of failure and handle traffic spikes.`,
      `How would you design rate limiting, authentication, and API security for public endpoints?`,
      `Describe how you structure observability—logging, metrics, and tracing—in distributed services.`,
      `How do you handle eventual consistency versus strong consistency in user-facing workflows?`,
      `What trade-offs do you evaluate when splitting or keeping a modular monolith vs. microservices?`,
      `How would you migrate a live production database schema with zero downtime?`,
      closing,
    ],
  };

  return byType[interviewType] || byType.technical;
}

export function saveLocalInterviewSession(session: StoredLocalInterview): void {
  try {
    const existingRaw = localStorage.getItem(LOCAL_INTERVIEWS_KEY);
    const existing: Record<string, StoredLocalInterview> = existingRaw
      ? JSON.parse(existingRaw)
      : {};
    existing[session.id] = session;
    localStorage.setItem(LOCAL_INTERVIEWS_KEY, JSON.stringify(existing));
  } catch (err) {
    console.warn("Unable to save local interview session:", err);
  }
}

export function getLocalInterviewSession(
  id: string
): StoredLocalInterview | null {
  try {
    const existingRaw = localStorage.getItem(LOCAL_INTERVIEWS_KEY);
    if (!existingRaw) return null;
    const existing: Record<string, StoredLocalInterview> = JSON.parse(existingRaw);
    return existing[id] || null;
  } catch (err) {
    console.warn("Unable to read local interview session:", err);
    return null;
  }
}

export function buildLocalInterviewReport(session: StoredLocalInterview) {
  const candidateMessages = session.messages.filter(
    (m) => m.role === "candidate"
  );
  const avgLength =
    candidateMessages.length > 0
      ? Math.round(
          candidateMessages.reduce((acc, m) => acc + m.content.trim().length, 0) /
            candidateMessages.length
        )
      : 0;

  const responseDepthBoost = Math.min(20, Math.floor(avgLength / 15));
  const completionBoost = Math.min(15, candidateMessages.length * 3);
  const penalty = Math.min(
    15,
    session.behavior_flags.tabSwitchCount * 4 +
      Math.floor(session.behavior_flags.gazeDeviationCount / 3)
  );

  const communication = Math.max(55, Math.min(96, 68 + responseDepthBoost));
  const problemSolving = Math.max(
    55,
    Math.min(95, 65 + Math.floor((responseDepthBoost + completionBoost) / 2))
  );
  const behavioralFit = Math.max(55, Math.min(95, 74 + completionBoost - penalty));
  const overall = Math.round((communication + problemSolving + behavioralFit) / 3);

  const engagementLevel =
    session.behavior_flags.tabSwitchCount > 2 ||
    session.behavior_flags.gazeDeviationCount > 5
      ? "Medium"
      : "High";

  return {
    id: `report-${session.id}`,
    interview_id: session.id,
    overall_score: overall,
    problem_solving_score: problemSolving,
    problem_solving_feedback:
      avgLength >= 80
        ? "Provided structured, detailed responses addressing the technical and situational prompts."
        : "Responses covered key points; adding more concrete examples and metrics will strengthen future answers.",
    communication_score: communication,
    communication_feedback:
      candidateMessages.length >= 4
        ? "Maintained clear, consistent communication across interview questions."
        : "Completed initial prompts; fuller elaboration across all questions is recommended.",
    behavioral_fit_score: behavioralFit,
    behavioral_fit_feedback:
      engagementLevel === "High"
        ? "Consistent focus and engagement throughout the interview session."
        : "Some focus or tab-switch deviations were recorded during the session.",
    strengths: [
      `Completed ${candidateMessages.length} responses for the ${session.resume_analysis.role} (${session.interview_type}) interview`,
      "Clear written/spoken articulation of thoughts",
      engagementLevel === "High"
        ? "Strong session focus and engagement"
        : "Demonstrated willingness to tackle multi-part questions",
    ],
    growth_areas: [
      avgLength < 100
        ? "Expand answers with concrete STAR-method outcomes and measurable impact"
        : "Continue refining concise executive summaries before diving into details",
      "Practice follow-up trade-off explanations under timed conditions",
    ],
    summary: `Local practice session report for ${session.resume_analysis.role} (${session.resume_analysis.difficulty} · ${session.interview_type}). Candidate answered ${candidateMessages.length} questions with an overall score of ${overall}/100.`,
    recommendation:
      overall >= 78
        ? "Recommend for next round"
        : overall >= 62
        ? "Further review needed"
        : "Not recommended",
    engagement_level: engagementLevel,
    gaze_deviation_count: session.behavior_flags.gazeDeviationCount,
    consistency_flag: session.behavior_flags.tabSwitchCount > 3,
    passed_to_hr: false,
    hr_notified_at: null,
    created_at: session.completed_at || new Date().toISOString(),
  };
}
