import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";

const Index = lazy(() => import("./pages/Index"));
const InterviewRoom = lazy(() => import("./pages/InterviewRoom"));
const InterviewReport = lazy(() => import("./pages/InterviewReport"));
const HRDashboard = lazy(() => import("./pages/HRDashboard"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
    Loading...
  </div>
);

const isMissingSupabaseEnvInDev =
  import.meta.env.DEV &&
  (!import.meta.env.VITE_SUPABASE_URL?.trim() ||
    (!import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() &&
      !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()));

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      {isMissingSupabaseEnvInDev && (
        <div
          role="alert"
          className="bg-destructive/15 border-b border-destructive/30 px-4 py-2 text-center text-xs font-medium text-destructive"
        >
          Missing Supabase configuration: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.
        </div>
      )}
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/interview" element={<InterviewRoom />} />
            <Route path="/interview/report/:interviewId" element={<InterviewReport />} />
            <Route path="/hr" element={<HRDashboard />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
