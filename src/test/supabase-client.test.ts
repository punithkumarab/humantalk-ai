import { describe, it, expect, vi, afterEach } from "vitest";

describe("Supabase client safety", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("does not throw when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    vi.resetModules();

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const clientModule = await import("@/integrations/supabase/client");

    expect(clientModule.isSupabaseConfigured).toBe(false);
    expect(clientModule.supabaseConfigError).toMatch(/VITE_SUPABASE_URL/);
    expect(clientModule.supabaseConfigError).toMatch(/VITE_SUPABASE_ANON_KEY/);

    const { data, error } = await clientModule.supabase
      .from("interviews")
      .select("*");
    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);

    errorSpy.mockRestore();
  });
});
