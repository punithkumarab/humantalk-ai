import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import InterviewRoom from "@/pages/InterviewRoom";
import CTA from "@/components/CTA";

const mockSingle = vi.fn();
const mockStartTracking = vi.fn().mockResolvedValue(null);
const mockStopTracking = vi.fn();
const mockStartListening = vi.fn();
const mockStopListening = vi.fn();
const mockResetTranscript = vi.fn();
const mockSpeak = vi.fn().mockResolvedValue(undefined);
const mockStopSpeak = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabaseUrl: "https://example.supabase.co",
  supabaseAnonKey: "test-anon-key",
  isSupabaseConfigured: true,
  supabaseConfigError: null,
  supabase: {
    from: () => ({
      insert: () => ({
        select: () => ({
          single: mockSingle,
        }),
      }),
      update: () => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    }),
    storage: {
      from: () => ({
        upload: vi.fn(),
        getPublicUrl: () => ({ data: { publicUrl: "" } }),
      }),
    },
  },
}));

vi.mock("@/hooks/useFaceApiTracking", () => ({
  useFaceApiTracking: () => ({
    isTracking: false,
    faceDetected: true,
    multipleFaces: false,
    gazeDeviationCount: 0,
    gazeEvents: [],
    dominantExpression: "neutral",
    lookingAtScreen: true,
    eyesOpen: true,
    currentExpression: null,
    isModelLoaded: false,
    startTracking: mockStartTracking,
    stopTracking: mockStopTracking,
  }),
}));

vi.mock("@/hooks/useSpeechRecognition", () => ({
  useSpeechRecognition: () => ({
    transcript: "",
    isListening: false,
    startListening: mockStartListening,
    stopListening: mockStopListening,
    resetTranscript: mockResetTranscript,
    isSupported: false,
    error: null,
  }),
}));

vi.mock("@/hooks/useTextToSpeech", () => ({
  useTextToSpeech: () => ({
    speak: mockSpeak,
    stop: mockStopSpeak,
    isSpeaking: false,
    isSupported: false,
  }),
}));

describe("Interview Start Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("shows validation message when Target Role is missing", async () => {
    render(
      <MemoryRouter initialEntries={["/interview"]}>
        <Routes>
          <Route path="/interview" element={<InterviewRoom />} />
        </Routes>
      </MemoryRouter>
    );

    const startBtn = screen.getByRole("button", { name: /start your interview/i });
    expect(startBtn).not.toBeDisabled();
    fireEvent.click(startBtn);

    expect(
      await screen.findByText(/please enter the target role you are interviewing for/i)
    ).toBeInTheDocument();
    expect(mockSingle).not.toHaveBeenCalled();
  });

  it("initializes backend session, enters live screen, and loads first question", async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: "uuid-1234" },
      error: null,
    });

    render(
      <MemoryRouter initialEntries={["/interview?type=aiml"]}>
        <Routes>
          <Route path="/interview" element={<InterviewRoom />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/target role/i), {
      target: { value: "AI Engineer" },
    });

    fireEvent.click(screen.getByRole("button", { name: /start your interview/i }));

    expect(
      await screen.findByText(/AI Engineer Interview in Progress/i)
    ).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByText(/Question 1 of 6/i)).toBeInTheDocument();
      },
      { timeout: 4500 }
    );

    const textarea = screen.getByPlaceholderText(/type your response here/i);
    fireEvent.change(textarea, {
      target: { value: "I built an end-to-end RAG evaluation pipeline." },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));

    expect(
      screen.getByText("I built an end-to-end RAG evaluation pipeline.")
    ).toBeInTheDocument();
  });

  it("shows retry and practice fallback when backend fails, and launches practice mode", async () => {
    mockSingle.mockRejectedValueOnce(new Error("Failed to fetch"));

    render(
      <MemoryRouter initialEntries={["/interview"]}>
        <Routes>
          <Route path="/interview" element={<InterviewRoom />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/target role/i), {
      target: { value: "Frontend Engineer" },
    });

    fireEvent.click(screen.getByRole("button", { name: /start your interview/i }));

    expect(
      await screen.findByText(/unable to initialize remote session/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();

    const practiceBtn = screen.getByRole("button", {
      name: /continue in practice mode/i,
    });
    fireEvent.click(practiceBtn);

    expect(
      await screen.findByText(/Frontend Engineer Interview in Progress/i)
    ).toBeInTheDocument();
  });

  it("CTA Start Your Interview button navigates to /interview", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<CTA />} />
          <Route path="/interview" element={<div>Interview Route</div>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /start your interview/i }));
    expect(await screen.findByText("Interview Route")).toBeInTheDocument();
  });
});
