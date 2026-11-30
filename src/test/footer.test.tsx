import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Footer from "@/components/Footer";

describe("Footer", () => {
  it("renders developer details and accessible contact links", () => {
    render(<Footer />);

    expect(screen.getByText("Developer")).toBeInTheDocument();
    expect(screen.getByText("Punith Kumar A.B")).toBeInTheDocument();
    expect(
      screen.getByText("B.E. in Artificial Intelligence and Machine Learning Engineering")
    ).toBeInTheDocument();
    expect(screen.getByText("Davanagere, Karnataka, India")).toBeInTheDocument();
    expect(screen.getByText("Connect with me:")).toBeInTheDocument();

    const githubLink = screen.getByRole("link", {
      name: /visit punith kumar a\.b on github/i,
    });
    expect(githubLink).toHaveAttribute("href", "https://github.com/punithkumarab");
    expect(githubLink).toHaveAttribute("target", "_blank");
    expect(githubLink).toHaveAttribute("rel", "noopener noreferrer");

    const linkedinLink = screen.getByRole("link", {
      name: /visit punith kumar a\.b on linkedin/i,
    });
    expect(linkedinLink).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/punithkumarab/"
    );
    expect(linkedinLink).toHaveAttribute("target", "_blank");
    expect(linkedinLink).toHaveAttribute("rel", "noopener noreferrer");

    const gmailLink = screen.getByRole("link", {
      name: /send email to punith kumar a\.b via gmail/i,
    });
    expect(gmailLink).toHaveAttribute("href", "mailto:punithkumar0927@gmail.com");

    expect(
      screen.getByText(/© \d{4} HumanTalk AI\. All rights reserved\./i)
    ).toBeInTheDocument();
  });
});
