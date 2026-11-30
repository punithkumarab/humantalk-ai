import { useState, useCallback } from "react";
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface ResumeUploadProps {
  onResumeAnalyzed: (analysis: ResumeAnalysis) => void;
  onResumeCleared?: () => void;
}

export interface ResumeAnalysis {
  name: string;
  skills: string[];
  experience: string[];
  education: string[];
  summary: string;
  dynamicQuestions: string[];
}

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
const ALLOWED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
];

function buildLocalResumeFallback(selectedFile: File, rawText: string): ResumeAnalysis {
  const baseName = selectedFile.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ").trim();
  const knownSkills = [
    "React",
    "TypeScript",
    "JavaScript",
    "Python",
    "Node.js",
    "SQL",
    "PostgreSQL",
    "AWS",
    "Docker",
    "Machine Learning",
    "TensorFlow",
    "PyTorch",
    "Tailwind CSS",
  ];
  const detectedSkills = knownSkills.filter((skill) =>
    rawText.toLowerCase().includes(skill.toLowerCase())
  );

  return {
    name: baseName || "Candidate",
    skills: detectedSkills.length > 0 ? detectedSkills : ["Problem Solving", "Communication", "Software Engineering"],
    experience: rawText
      ? [rawText.slice(0, 180).trim()]
      : [`Resume file attached: ${selectedFile.name}`],
    education: [],
    summary: `Candidate attached resume (${selectedFile.name}).`,
    dynamicQuestions: [],
  };
}

const ResumeUpload = ({ onResumeAnalyzed, onResumeCleared }: ResumeUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [rawTextCache, setRawTextCache] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAnalyzed, setIsAnalyzed] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const validateFile = (selectedFile: File): string | null => {
    const ext = selectedFile.name.split(".").pop()?.toLowerCase();
    const validExt = ["pdf", "doc", "docx", "txt", "png", "jpg", "jpeg", "webp"].includes(ext || "");
    if (!ALLOWED_TYPES.includes(selectedFile.type) && !validExt) {
      return "Please upload a PDF, Word document, TXT, or image file.";
    }
    if (selectedFile.size > MAX_FILE_SIZE) {
      return `File size must be less than 100MB. Your file is ${(selectedFile.size / (1024 * 1024)).toFixed(1)}MB.`;
    }
    return null;
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const processFile = async (selectedFile: File) => {
    setError(null);
    setIsAnalyzed(false);

    const validationError = validateFile(selectedFile);
    if (validationError) {
      setError(validationError);
      toast.error(validationError);
      return;
    }

    setFile(selectedFile);

    let extractedText = "";
    if (selectedFile.type === "text/plain" || selectedFile.name.toLowerCase().endsWith(".txt")) {
      extractedText = await selectedFile.text().catch(() => "");
      setRawTextCache(extractedText);
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
      const msg = "AI resume service is not configured. You can still attach your resume locally.";
      setError(msg);
      toast.warning(msg);
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    const progressInterval = setInterval(() => {
      setUploadProgress((prev) => (prev >= 90 ? prev : prev + 10));
    }, 200);

    try {
      const fileExt = selectedFile.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("resumes")
        .upload(fileName, selectedFile, {
          cacheControl: "3600",
          upsert: false,
        });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      setIsUploading(false);
      setIsAnalyzing(true);

      const { data: urlData } = supabase.storage
        .from("resumes")
        .getPublicUrl(fileName);

      const resumeText =
        extractedText ||
        `File: ${selectedFile.name}\nType: ${selectedFile.type}\nSize: ${(selectedFile.size / 1024).toFixed(1)}KB\n\nNote: This is a ${selectedFile.type} file. Please analyze based on the file name and any available context.`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const analysisResponse = await fetch(`${supabaseUrl}/functions/v1/analyze-resume`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({
          resumeText,
          fileName: selectedFile.name,
          fileUrl: urlData?.publicUrl,
        }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeoutId));

      if (!analysisResponse.ok) {
        const errorData = await analysisResponse.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to analyze resume (HTTP ${analysisResponse.status})`);
      }

      const analysisData = await analysisResponse.json();
      if (!analysisData.success || !analysisData.analysis) {
        throw new Error(analysisData.error || "Failed to analyze resume");
      }

      setIsAnalyzing(false);
      setIsAnalyzed(true);
      toast.success("Resume analyzed! Click Start Your Interview when ready.");
      onResumeAnalyzed(analysisData.analysis);
    } catch (err: unknown) {
      clearInterval(progressInterval);
      setIsUploading(false);
      setIsAnalyzing(false);

      const message = err instanceof Error ? err.message : "Failed to upload resume.";
      let errorMessage = "Unable to analyze resume via AI service. You can retry or attach it locally.";

      if (message.includes("413") || message.includes("Payload Too Large")) {
        errorMessage = "File is too large. Please use a smaller file.";
      } else if (message.includes("abort") || message.includes("504") || message.includes("timeout")) {
        errorMessage = "Resume analysis timed out. You can retry or attach it locally.";
      } else if (message && !message.includes("Failed to fetch")) {
        errorMessage = message;
      }

      setError(errorMessage);
      toast.error(errorMessage);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      processFile(droppedFile);
    }
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processFile(selectedFile);
    }
  };

  const handleAttachLocally = () => {
    if (!file) return;
    const fallback = buildLocalResumeFallback(file, rawTextCache);
    setError(null);
    setIsAnalyzed(true);
    toast.success("Resume attached locally!");
    onResumeAnalyzed(fallback);
  };

  const handleClear = () => {
    setFile(null);
    setRawTextCache("");
    setError(null);
    setIsAnalyzed(false);
    setUploadProgress(0);
    onResumeCleared?.();
  };

  return (
    <div className="w-full">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative border-2 border-dashed rounded-xl p-6 transition-all duration-300 text-center",
          isDragging
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-border hover:border-primary/50",
          error && "border-destructive/60 bg-destructive/5"
        )}
      >
        {isUploading || isAnalyzing ? (
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            </div>
            <div>
              <p className="font-medium text-sm text-foreground">
                {isAnalyzing ? "Analyzing your resume..." : "Uploading..."}
              </p>
              {isUploading && (
                <div className="mt-2 w-full bg-muted rounded-full h-2 overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        ) : file && isAnalyzed ? (
          <div className="flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center shrink-0">
                <CheckCircle className="w-5 h-5 text-success" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-sm text-foreground truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB · Ready for interview
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              aria-label="Remove attached resume"
              className="relative z-10 shrink-0"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        ) : file && error ? (
          <div className="space-y-3 relative z-10">
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6 text-destructive" />
            </div>
            <div className="space-y-1">
              <p className="font-medium text-sm text-foreground">{file.name}</p>
              <p className="text-xs text-destructive">{error}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => processFile(file)}
                className="gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Upload
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAttachLocally}
              >
                Attach Locally
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
              >
                Remove
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
              {error ? (
                <AlertCircle className="w-6 h-6 text-destructive" />
              ) : (
                <Upload className="w-6 h-6 text-muted-foreground" />
              )}
            </div>
            <div className="space-y-1">
              <p className="font-medium text-sm text-foreground">
                {error || "Drop your resume here (optional)"}
              </p>
              <p className="text-xs text-muted-foreground">
                PDF, Word, TXT, or image files up to 100MB
              </p>
            </div>
          </>
        )}

        {(!file || (!isUploading && !isAnalyzing && !isAnalyzed && !error)) && (
          <input
            type="file"
            accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
            onChange={handleFileInput}
            aria-label="Upload resume file"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            disabled={isUploading || isAnalyzing}
          />
        )}
      </div>

      {!file && !isUploading && !isAnalyzing && (
        <div className="mt-3 text-center">
          <Button type="button" variant="outline" size="sm" className="gap-2" asChild>
            <label className="cursor-pointer">
              <FileText className="w-4 h-4" />
              Browse Files
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                onChange={handleFileInput}
                className="hidden"
              />
            </label>
          </Button>
        </div>
      )}
    </div>
  );
};

export default ResumeUpload;
