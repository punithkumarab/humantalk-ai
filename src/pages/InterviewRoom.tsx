import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Video,
  Mic,
  MicOff,
  VideoOff,
  Send,
  RotateCcw,
  Loader2,
  Volume2,
  VolumeX,
  Eye,
  ArrowRight,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ResumeUpload, { ResumeAnalysis } from "@/components/interview/ResumeUpload";
import BehaviorMonitor from "@/components/interview/BehaviorMonitor";
import CandidateWebcam from "@/components/interview/CandidateWebcam";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useTextToSpeech } from "@/hooks/useTextToSpeech";
import { useFaceApiTracking } from "@/hooks/useFaceApiTracking";
import { useTabVisibility } from "@/hooks/useTabVisibility";
import { supabase } from "@/integrations/supabase/client";
import {
  INTERVIEW_TYPE_OPTIONS,
  DIFFICULTY_OPTIONS,
  DURATION_OPTIONS,
  InterviewConfig,
  InterviewValidationErrors,
  validateInterviewConfig,
  buildTailoredQuestions,
  isLocalInterviewId,
  saveLocalInterviewSession,
} from "@/lib/interviewSession";

type InterviewStage = "upload" | "interview" | "complete";

interface Message {
  id: string;
  role: "interviewer" | "candidate";
  content: string;
  timestamp: Date;
}

const DEFAULT_QUESTIONS = [
  "Tell me about yourself and your background.",
  "What interests you about this position?",
  "Describe a challenging project you've worked on.",
  "How do you handle tight deadlines and pressure?",
  "Where do you see yourself in 5 years?",
  "Do you have any questions for me?",
];

const DEMO_RESUME_ANALYSIS: ResumeAnalysis = {
  name: "Demo Candidate",
  skills: ["React", "TypeScript", "Node.js", "PostgreSQL", "AWS"],
  experience: ["5 years as Full Stack Developer at Tech Corp"],
  education: ["BS Computer Science"],
  summary: "Experienced developer with strong technical skills",
  dynamicQuestions: [
    "Tell me about your experience with React and TypeScript.",
    "Describe a challenging project you worked on recently.",
    "How do you approach debugging complex issues?",
    "What interests you about this position?",
    "Where do you see yourself in 5 years?",
    "Do you have any questions for me?",
  ],
};

const VALID_TYPES = new Set<string>(INTERVIEW_TYPE_OPTIONS.map((t) => t.value));

const InterviewRoom = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDemo = searchParams.get("demo") === "true";
  const initialTypeParam = searchParams.get("type") || "";
  const initialType = VALID_TYPES.has(initialTypeParam) ? initialTypeParam : "technical";

  const [config, setConfig] = useState<InterviewConfig>({
    role: "",
    interviewType: initialType,
    difficulty: "intermediate",
    duration: "15",
  });
  const [validationErrors, setValidationErrors] = useState<InterviewValidationErrors>({});
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [stage, setStage] = useState<InterviewStage>("upload");
  const [resumeAnalysis, setResumeAnalysis] = useState<ResumeAnalysis | null>(null);
  const [interviewQuestions, setInterviewQuestions] = useState<string[]>(DEFAULT_QUESTIONS);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [candidateResponse, setCandidateResponse] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isInterviewerTyping, setIsInterviewerTyping] = useState(false);
  const [isTTSEnabled, setIsTTSEnabled] = useState(true);
  const [interviewId, setInterviewId] = useState<string | null>(null);
  const [interviewStartTime, setInterviewStartTime] = useState<Date | null>(null);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);

  const questionIndexRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scheduleTimeout = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, delayMs);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearScheduledTimeouts = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearScheduledTimeouts();
    };
  }, [clearScheduledTimeouts]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isInterviewerTyping]);

  const {
    transcript,
    isListening,
    startListening,
    stopListening,
    resetTranscript,
    isSupported,
  } = useSpeechRecognition();

  const { speak, stop: stopSpeaking, isSpeaking, isSupported: isTTSSupported } = useTextToSpeech({
    rate: 0.95,
    pitch: 1.0,
  });

  const {
    isTracking,
    faceDetected,
    gazeDeviationCount,
    gazeEvents,
    dominantExpression,
    lookingAtScreen,
    eyesOpen,
    isModelLoaded,
    startTracking,
    stopTracking,
  } = useFaceApiTracking({
    onGazeDeviation: (event) => {
      if (event.type === "multiple_faces") {
        toast.warning("Multiple faces detected", { id: "multi-face" });
      } else if (event.type === "looking_away") {
        toast.warning("Please look at the screen", { id: "looking-away" });
      }
    },
  });

  const {
    isVisible,
    tabSwitchCount,
    totalHiddenTime,
  } = useTabVisibility();

  const speakMessage = useCallback(
    async (text: string) => {
      if (isTTSEnabled && isTTSSupported) {
        if (isListening) {
          stopListening();
        }
        try {
          await speak(text);
          if (isMicOn) {
            startListening();
          }
        } catch (error) {
          console.error("TTS error:", error);
        }
      }
    },
    [isTTSEnabled, isTTSSupported, isListening, stopListening, speak, isMicOn, startListening]
  );

  const startTrackingRef = useRef(startTracking);
  const stopTrackingRef = useRef(stopTracking);

  useEffect(() => {
    startTrackingRef.current = startTracking;
    stopTrackingRef.current = stopTracking;
  }, [startTracking, stopTracking]);

  // Start behavioral tracking when interview begins
  useEffect(() => {
    let active = true;
    const initTracking = async () => {
      if (stage === "interview") {
        const stream = await startTrackingRef.current();
        if (active && stream) {
          setWebcamStream(stream);
        }
        if (active) {
          setInterviewStartTime(new Date());
        }
      } else if (stage === "complete") {
        stopTrackingRef.current();
        setWebcamStream(null);
      }
    };

    initTracking();

    return () => {
      active = false;
      stopTrackingRef.current();
      setWebcamStream(null);
    };
  }, [stage]);

  // Update candidate response with speech transcript
  useEffect(() => {
    if (transcript.trim()) {
      setCandidateResponse(transcript.trim());
    }
  }, [transcript]);

  const askQuestionAt = useCallback(
    (index: number, questions: string[]) => {
      if (index >= questions.length) {
        return;
      }

      setIsInterviewerTyping(true);
      scheduleTimeout(() => {
        const questionText = questions[index];
        const question: Message = {
          id: `${Date.now()}-q-${index}`,
          role: "interviewer",
          content: questionText,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, question]);
        questionIndexRef.current = index + 1;
        setCurrentQuestionIndex(index + 1);
        setIsInterviewerTyping(false);
        speakMessage(questionText);
      }, 800);
    },
    [scheduleTimeout, speakMessage]
  );

  const launchInterviewStage = useCallback(
    (
      sessionId: string,
      activeConfig: InterviewConfig,
      questions: string[],
      analysis: ResumeAnalysis
    ) => {
      clearScheduledTimeouts();
      setInterviewId(sessionId);
      setInterviewQuestions(questions);
      setMessages([]);
      setCandidateResponse("");
      resetTranscript();
      questionIndexRef.current = 0;
      setCurrentQuestionIndex(0);
      setStage("interview");

      scheduleTimeout(() => {
        const candidateName = analysis.name || "there";
        const skillsText =
          analysis.skills.length > 0
            ? ` and your background in ${analysis.skills.slice(0, 3).join(", ")}`
            : "";
        const greetingText = `Hello ${candidateName}! I'm Alex, your AI interviewer today for the ${activeConfig.role.trim()} (${activeConfig.interviewType}) interview${skillsText}. Let's begin!`;
        const greeting: Message = {
          id: `${Date.now()}-greeting`,
          role: "interviewer",
          content: greetingText,
          timestamp: new Date(),
        };
        setMessages([greeting]);
        speakMessage(greetingText);

        scheduleTimeout(
          () => {
            askQuestionAt(0, questions);
          },
          isTTSEnabled && isTTSSupported ? 3000 : 1200
        );
      }, 300);
    },
    [clearScheduledTimeouts, resetTranscript, scheduleTimeout, speakMessage, askQuestionAt, isTTSEnabled, isTTSSupported]
  );

  const initializeSession = useCallback(
    async (
      forcePracticeMode: boolean,
      overrideConfig?: InterviewConfig,
      overrideAnalysis?: ResumeAnalysis | null
    ) => {
      const activeConfig = overrideConfig || config;
      const activeAnalysis = overrideAnalysis !== undefined ? overrideAnalysis : resumeAnalysis;

      const { valid, errors } = validateInterviewConfig(activeConfig);
      setValidationErrors(errors);
      if (!valid) {
        const firstError =
          errors.role || errors.interviewType || errors.difficulty || errors.duration || "Please fill in all required fields.";
        toast.error(firstError);
        return;
      }

      setStartError(null);
      setIsStarting(true);

      const questions = buildTailoredQuestions(activeConfig, activeAnalysis);
      const sessionAnalysis: ResumeAnalysis & {
        role: string;
        difficulty: string;
        durationMinutes: number;
      } = {
        name: activeAnalysis?.name || "Candidate",
        skills: activeAnalysis?.skills || [],
        experience: activeAnalysis?.experience || [],
        education: activeAnalysis?.education || [],
        summary:
          activeAnalysis?.summary ||
          `${activeConfig.role.trim()} candidate (${activeConfig.difficulty} · ${activeConfig.interviewType})`,
        dynamicQuestions: questions,
        role: activeConfig.role.trim(),
        difficulty: activeConfig.difficulty,
        durationMinutes: Number(activeConfig.duration),
      };

      if (forcePracticeMode) {
        const localId = `local-${Date.now()}`;
        saveLocalInterviewSession({
          id: localId,
          interview_type: activeConfig.interviewType,
          status: "in_progress",
          started_at: new Date().toISOString(),
          completed_at: null,
          duration_seconds: null,
          resume_analysis: sessionAnalysis,
          gaze_events: [],
          behavior_flags: {
            tabSwitchCount: 0,
            totalHiddenTime: 0,
            gazeDeviationCount: 0,
            multipleFacesDetected: false,
            eyesClosedEvents: 0,
            lookingAwayEvents: 0,
            suspiciousExpressions: 0,
          },
          messages: [],
        });
        setIsStarting(false);
        toast.success("Started interview in local practice mode!");
        launchInterviewStage(localId, activeConfig, questions, sessionAnalysis);
        return;
      }

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      if (!supabaseUrl || !supabaseKey) {
        setIsStarting(false);
        const msg =
          "Backend environment variables (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY) are not configured.";
        setStartError(msg);
        toast.error("Interview backend is not configured.");
        return;
      }

      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          window.setTimeout(
            () => reject(new Error("Request timed out while connecting to the interview backend.")),
            8000
          )
        );

        const insertPromise = supabase
          .from("interviews")
          .insert({
            interview_type: activeConfig.interviewType,
            status: "in_progress",
            resume_analysis: sessionAnalysis as any,
            started_at: new Date().toISOString(),
          })
          .select()
          .single();

        const { data: interviewData, error } = await Promise.race([
          insertPromise,
          timeoutPromise,
        ]);

        if (error || !interviewData) {
          throw new Error(error?.message || "Failed to initialize interview session.");
        }

        setIsStarting(false);
        toast.success("Interview session initialized!");
        launchInterviewStage(interviewData.id, activeConfig, questions, sessionAnalysis);
      } catch (err: unknown) {
        setIsStarting(false);
        const rawMessage = err instanceof Error ? err.message : "Unknown backend error";
        const friendlyMessage = rawMessage.includes("Failed to fetch")
          ? "Could not connect to the interview backend service. Please check your internet connection or Supabase configuration and retry, or continue in Practice Mode."
          : `Unable to start interview session: ${rawMessage}`;
        console.error("Failed to initialize interview session:", err);
        setStartError(friendlyMessage);
        toast.error("Failed to connect to interview backend. You can retry or use Practice Mode.");
      }
    },
    [config, resumeAnalysis, launchInterviewStage]
  );

  // Auto-start demo mode if ?demo=true
  useEffect(() => {
    if (isDemo && stage === "upload") {
      const demoConfig: InterviewConfig = {
        role: "Full Stack Developer",
        interviewType: "technical",
        difficulty: "intermediate",
        duration: "15",
      };
      setConfig(demoConfig);
      setResumeAnalysis(DEMO_RESUME_ANALYSIS);
      initializeSession(true, demoConfig, DEMO_RESUME_ANALYSIS);
    }
  }, [isDemo]);

  const handleResumeAnalyzed = (analysis: ResumeAnalysis) => {
    setResumeAnalysis(analysis);
    if (!config.role.trim() && analysis.experience?.length > 0) {
      setConfig((prev) => ({
        ...prev,
        role: prev.role || "Software Engineer",
      }));
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    initializeSession(false);
  };

  const endInterview = async (finalMessages: Message[]) => {
    setIsProcessing(true);
    stopSpeaking();
    stopTracking();

    const closingText =
      "Thank you for your time today! Your responses have been recorded and will be reviewed by our HR team. You'll receive feedback within 48 hours. Best of luck!";
    const closingMessage: Message = {
      id: `${Date.now()}-closing`,
      role: "interviewer",
      content: closingText,
      timestamp: new Date(),
    };
    const allMessages = [...finalMessages, closingMessage];

    const duration = interviewStartTime
      ? Math.floor((Date.now() - interviewStartTime.getTime()) / 1000)
      : null;

    const behaviorFlags = {
      tabSwitchCount,
      totalHiddenTime,
      gazeDeviationCount,
      multipleFacesDetected: gazeEvents.some((e) => e.type === "multiple_faces"),
      eyesClosedEvents: gazeEvents.filter((e) => e.type === "eyes_closed").length,
      lookingAwayEvents: gazeEvents.filter((e) => e.type === "looking_away").length,
      suspiciousExpressions: gazeEvents.filter((e) => e.type === "suspicious_expression").length,
    };

    if (interviewId) {
      if (isLocalInterviewId(interviewId)) {
        saveLocalInterviewSession({
          id: interviewId,
          interview_type: config.interviewType,
          status: "completed",
          started_at: interviewStartTime?.toISOString() || new Date().toISOString(),
          completed_at: new Date().toISOString(),
          duration_seconds: duration,
          resume_analysis: {
            name: resumeAnalysis?.name || "Candidate",
            skills: resumeAnalysis?.skills || [],
            experience: resumeAnalysis?.experience || [],
            education: resumeAnalysis?.education || [],
            summary: resumeAnalysis?.summary || "",
            dynamicQuestions: interviewQuestions,
            role: config.role.trim(),
            difficulty: config.difficulty,
            durationMinutes: Number(config.duration),
          },
          gaze_events: gazeEvents as unknown as Array<Record<string, unknown>>,
          behavior_flags: behaviorFlags,
          messages: allMessages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: m.timestamp.toISOString(),
          })),
        });
      } else {
        try {
          await supabase
            .from("interviews")
            .update({
              status: "completed",
              completed_at: new Date().toISOString(),
              duration_seconds: duration,
              gaze_events: gazeEvents as any,
              behavior_flags: behaviorFlags as any,
            })
            .eq("id", interviewId);

          const messagesToSave = allMessages.map((m) => ({
            interview_id: interviewId,
            role: m.role,
            content: m.content,
            timestamp: m.timestamp.toISOString(),
          }));

          await supabase.from("interview_messages").insert(messagesToSave);
        } catch (err) {
          console.error("Failed to save interview data:", err);
        }
      }
    }

    scheduleTimeout(() => {
      setMessages(allMessages);
      setIsProcessing(false);
      setStage("complete");
      speakMessage(closingText);
      toast.success("Interview completed! Your report is ready.");
    }, 1000);
  };

  const handleSubmitResponse = () => {
    if (!candidateResponse.trim()) {
      toast.error("Please provide a response before continuing.");
      return;
    }

    if (isListening) {
      stopListening();
    }

    const response: Message = {
      id: `${Date.now()}-candidate`,
      role: "candidate",
      content: candidateResponse.trim(),
      timestamp: new Date(),
    };
    const updatedMessages = [...messages, response];
    setMessages(updatedMessages);
    setCandidateResponse("");
    resetTranscript();

    const nextIndex = questionIndexRef.current;
    if (nextIndex >= interviewQuestions.length) {
      endInterview(updatedMessages);
    } else {
      askQuestionAt(nextIndex, interviewQuestions);
    }
  };

  const toggleTTS = () => {
    if (isSpeaking) {
      stopSpeaking();
    }
    setIsTTSEnabled(!isTTSEnabled);
    toast.success(isTTSEnabled ? "Voice disabled" : "Voice enabled");
  };

  const toggleMic = () => {
    if (isMicOn) {
      stopListening();
    } else {
      if (isSpeaking) {
        stopSpeaking();
      }
      startListening();
    }
    setIsMicOn(!isMicOn);
  };

  const handleRestartVoice = () => {
    resetTranscript();
    setCandidateResponse("");
    startListening();
    toast.success("Voice input restarted!");
  };

  // Render setup / upload stage
  if (stage === "upload") {
    return (
      <div className="min-h-screen bg-gradient-soft flex items-center justify-center p-4 py-12">
        <div className="w-full max-w-2xl">
          <div className="mb-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate("/")}
              className="gap-2 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </Button>
          </div>

          <div className="text-center mb-8">
            <h1 className="font-display text-3xl md:text-4xl font-bold mb-3">
              Start Your <span className="text-gradient-hero">Interview</span>
            </h1>
            <p className="text-muted-foreground text-base md:text-lg">
              Configure your interview preferences and optionally attach a resume to begin.
            </p>
          </div>

          <Card className="border-border shadow-elevated bg-card">
            <CardHeader>
              <CardTitle className="font-display text-xl">Interview Setup</CardTitle>
              <CardDescription>
                Choose your target role, focus area, difficulty, and session duration.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
                {/* Target Role */}
                <div className="space-y-2">
                  <Label htmlFor="target-role">
                    Target Role <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="target-role"
                    type="text"
                    placeholder="e.g. Frontend Engineer, AI/ML Engineer, Product Manager"
                    value={config.role}
                    onChange={(e) => {
                      const val = e.target.value;
                      setConfig((prev) => ({ ...prev, role: val }));
                      if (validationErrors.role) {
                        setValidationErrors((prev) => ({ ...prev, role: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(validationErrors.role)}
                    aria-describedby={validationErrors.role ? "target-role-error" : undefined}
                    className={cn(validationErrors.role && "border-destructive focus-visible:ring-destructive")}
                  />
                  {validationErrors.role && (
                    <p id="target-role-error" role="alert" className="text-xs text-destructive">
                      {validationErrors.role}
                    </p>
                  )}
                </div>

                {/* Settings grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Interview Type */}
                  <div className="space-y-2">
                    <Label htmlFor="interview-type">
                      Interview Type <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={config.interviewType}
                      onValueChange={(value) => {
                        setConfig((prev) => ({ ...prev, interviewType: value }));
                        if (validationErrors.interviewType) {
                          setValidationErrors((prev) => ({ ...prev, interviewType: undefined }));
                        }
                      }}
                    >
                      <SelectTrigger
                        id="interview-type"
                        aria-invalid={Boolean(validationErrors.interviewType)}
                        className={cn(validationErrors.interviewType && "border-destructive")}
                      >
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        {INTERVIEW_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {validationErrors.interviewType && (
                      <p role="alert" className="text-xs text-destructive">
                        {validationErrors.interviewType}
                      </p>
                    )}
                  </div>

                  {/* Difficulty */}
                  <div className="space-y-2">
                    <Label htmlFor="interview-difficulty">
                      Difficulty <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={config.difficulty}
                      onValueChange={(value) => {
                        setConfig((prev) => ({ ...prev, difficulty: value }));
                        if (validationErrors.difficulty) {
                          setValidationErrors((prev) => ({ ...prev, difficulty: undefined }));
                        }
                      }}
                    >
                      <SelectTrigger
                        id="interview-difficulty"
                        aria-invalid={Boolean(validationErrors.difficulty)}
                        className={cn(validationErrors.difficulty && "border-destructive")}
                      >
                        <SelectValue placeholder="Select difficulty" />
                      </SelectTrigger>
                      <SelectContent>
                        {DIFFICULTY_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {validationErrors.difficulty && (
                      <p role="alert" className="text-xs text-destructive">
                        {validationErrors.difficulty}
                      </p>
                    )}
                  </div>

                  {/* Duration */}
                  <div className="space-y-2">
                    <Label htmlFor="interview-duration">
                      Duration <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={config.duration}
                      onValueChange={(value) => {
                        setConfig((prev) => ({ ...prev, duration: value }));
                        if (validationErrors.duration) {
                          setValidationErrors((prev) => ({ ...prev, duration: undefined }));
                        }
                      }}
                    >
                      <SelectTrigger
                        id="interview-duration"
                        aria-invalid={Boolean(validationErrors.duration)}
                        className={cn(validationErrors.duration && "border-destructive")}
                      >
                        <SelectValue placeholder="Select duration" />
                      </SelectTrigger>
                      <SelectContent>
                        {DURATION_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {validationErrors.duration && (
                      <p role="alert" className="text-xs text-destructive">
                        {validationErrors.duration}
                      </p>
                    )}
                  </div>
                </div>

                {/* Optional Resume Upload */}
                <div className="space-y-2">
                  <Label>Resume (Optional)</Label>
                  <ResumeUpload
                    onResumeAnalyzed={handleResumeAnalyzed}
                    onResumeCleared={() => setResumeAnalysis(null)}
                  />
                </div>

                {/* Backend Error & Retry / Practice Fallback */}
                {startError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Unable to Initialize Remote Session</AlertTitle>
                    <AlertDescription className="space-y-3">
                      <p>{startError}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => initializeSession(false)}
                          disabled={isStarting}
                          className="gap-1.5 bg-background text-foreground"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Retry
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => initializeSession(true)}
                          disabled={isStarting}
                        >
                          Continue in Practice Mode
                        </Button>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}

                <Button
                  type="submit"
                  variant="hero"
                  size="xl"
                  className="w-full group"
                  disabled={isStarting}
                >
                  {isStarting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Starting Interview...
                    </>
                  ) : (
                    <>
                      Start Your Interview
                      <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm px-4 py-3">
        <div className="container flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
            <span className="text-sm font-medium">
              {stage === "complete"
                ? "Interview Complete"
                : `${config.role || "Live"} Interview in Progress`}
            </span>
            {stage === "interview" && (
              <BehaviorMonitor
                isActive={isTracking}
                faceDetected={faceDetected}
                isVisible={isVisible}
                gazeDeviationCount={gazeDeviationCount}
                tabSwitchCount={tabSwitchCount}
              />
            )}
          </div>
          <div className="text-sm text-muted-foreground flex items-center">
            {isModelLoaded ? (
              <span className="flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-success" />
                <span>Eye tracking active</span>
                <span className="mx-2">•</span>
              </span>
            ) : stage === "interview" ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Loading face detection...</span>
                <span className="mx-2">•</span>
              </span>
            ) : null}
            Question {Math.min(currentQuestionIndex, interviewQuestions.length)} of{" "}
            {interviewQuestions.length}
          </div>
        </div>
      </header>

      <div className="flex-1 container py-6">
        <div className="grid lg:grid-cols-3 gap-6 h-full">
          {/* Video area */}
          <div className="lg:col-span-2 space-y-4">
            <div className="aspect-video bg-muted rounded-2xl relative overflow-hidden shadow-medium">
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-muted to-muted/50">
                <div className="text-center">
                  <div className="w-24 h-24 rounded-full bg-gradient-hero flex items-center justify-center mx-auto mb-4 shadow-glow">
                    <span className="text-3xl font-display font-bold text-primary-foreground">AR</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold">Alex Rivera</h3>
                  <p className="text-sm text-muted-foreground">Senior Interviewer</p>

                  {isInterviewerTyping && (
                    <div className="mt-4 flex items-center justify-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-primary animate-typing" />
                      <span
                        className="w-2 h-2 rounded-full bg-primary animate-typing"
                        style={{ animationDelay: "0.2s" }}
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-primary animate-typing"
                        style={{ animationDelay: "0.4s" }}
                      />
                      <span className="text-xs text-muted-foreground ml-2">Alex is thinking...</span>
                    </div>
                  )}
                </div>
              </div>

              <CandidateWebcam
                stream={webcamStream}
                isListening={isListening}
                faceDetected={faceDetected}
                lookingAtScreen={lookingAtScreen}
                eyesOpen={eyesOpen}
                dominantExpression={dominantExpression}
                className="absolute bottom-4 right-4 w-40 h-32 shadow-soft"
              />
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-3">
              <Button
                type="button"
                variant={isMicOn ? "secondary" : "destructive"}
                size="lg"
                className="rounded-full w-14 h-14"
                onClick={toggleMic}
                aria-label={isMicOn ? "Mute microphone" : "Unmute microphone"}
              >
                {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </Button>
              <Button
                type="button"
                variant={isVideoOn ? "secondary" : "destructive"}
                size="lg"
                className="rounded-full w-14 h-14"
                onClick={() => setIsVideoOn(!isVideoOn)}
                aria-label={isVideoOn ? "Turn off camera" : "Turn on camera"}
              >
                {isVideoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </Button>
              {isTTSSupported && (
                <Button
                  type="button"
                  variant={isTTSEnabled ? "secondary" : "outline"}
                  size="lg"
                  className="rounded-full w-14 h-14"
                  onClick={toggleTTS}
                  aria-label={isTTSEnabled ? "Mute interviewer voice" : "Enable interviewer voice"}
                  title={isTTSEnabled ? "Mute interviewer voice" : "Enable interviewer voice"}
                >
                  {isTTSEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                </Button>
              )}
            </div>
          </div>

          {/* Chat/Response area */}
          <div className="flex flex-col bg-card rounded-2xl border border-border shadow-soft overflow-hidden">
            {isSpeaking && (
              <div className="px-4 py-2 bg-primary/10 border-b border-border flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-primary animate-pulse" />
                <span className="text-xs text-primary font-medium">Alex is speaking...</span>
              </div>
            )}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 max-h-[400px]">
              {messages.length === 0 && !isInterviewerTyping && (
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Alex is joining the interview room...</span>
                </div>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "p-3 rounded-xl max-w-[90%]",
                    msg.role === "interviewer"
                      ? "bg-primary/10 mr-auto"
                      : "bg-secondary/20 ml-auto"
                  )}
                >
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    {msg.role === "interviewer" ? "Alex Rivera" : "You"}
                  </p>
                  <p className="text-sm">{msg.content}</p>
                </div>
              ))}

              {isProcessing && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Generating report...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {stage === "interview" && (
              <div className="p-4 border-t border-border">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      {isListening ? (
                        <span className="text-success flex items-center gap-1">
                          <span className="w-2 h-2 bg-success rounded-full animate-pulse" />
                          Listening...
                        </span>
                      ) : (
                        "Type or speak your response"
                      )}
                    </span>
                    {!isSupported && (
                      <span className="text-xs text-muted-foreground">
                        Text response active
                      </span>
                    )}
                  </div>

                  <Textarea
                    value={candidateResponse}
                    onChange={(e) => setCandidateResponse(e.target.value)}
                    placeholder="Type your response here..."
                    className="min-h-[100px] resize-none"
                  />

                  <div className="flex items-center gap-2">
                    {isSupported && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRestartVoice}
                        className="gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restart Voice
                      </Button>
                    )}
                    <Button
                      type="button"
                      onClick={handleSubmitResponse}
                      disabled={!candidateResponse.trim() || isProcessing}
                      className="ml-auto gap-2"
                    >
                      <Send className="w-4 h-4" />
                      Submit
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {stage === "complete" && (
              <div className="p-4 border-t border-border text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  Your interview has been recorded and submitted.
                </p>
                <div className="flex flex-col gap-2">
                  {interviewId && (
                    <Button
                      type="button"
                      onClick={() => navigate(`/interview/report/${interviewId}`)}
                    >
                      View Report
                    </Button>
                  )}
                  <Button type="button" variant="outline" onClick={() => navigate("/")}>
                    Return Home
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default InterviewRoom;
