import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DonorShoutouts, FeedbackForm } from "./SupporterFeedback";

describe("supporter and feedback UI", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn());
  });

  it("shows published supporter data safely and localizes anonymous acknowledgement", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ shoutouts: [
        { id: "anonymous", displayName: "Anonymous Supporter", message: undefined, isAnonymous: true, isPublished: true, displayOrder: 0, createdAt: "2026-07-15T00:00:00Z", updatedAt: "2026-07-15T00:00:00Z" },
        { id: "safe", displayName: "<script>Supporter</script>", message: "Thank you", isAnonymous: false, isPublished: true, displayOrder: 1, createdAt: "2026-07-15T00:00:00Z", updatedAt: "2026-07-15T00:00:00Z" },
      ] }),
    } as Response);
    const { container } = render(<DonorShoutouts language="th" />);
    expect(await screen.findByText("ผู้สนับสนุนไม่ประสงค์ออกนาม")).toBeInTheDocument();
    expect(screen.getByText("<script>Supporter</script>")).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
  });

  it("renders the planner shoutout as a compact one-line strip without another request", () => {
    render(<DonorShoutouts compact language="en" shoutouts={[{
      id: "compact",
      displayName: "Small supporter",
      message: "Keep building",
      donationAmount: 100,
      isAnonymous: false,
      isPublished: true,
      displayOrder: 0,
      createdAt: "2026-07-15T00:00:00Z",
      updatedAt: "2026-07-15T00:00:00Z",
    }]} />);
    expect(screen.getByText("Small supporter")).toBeInTheDocument();
    expect(screen.getByText("“Keep building”")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("submits feedback without authentication and clears only after success", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ ok: true }) } as Response);
    render(<FeedbackForm language="en" />);
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "The planner needs a clearer warning." } });
    fireEvent.change(screen.getByLabelText("Contact (optional)"), { target: { value: "student@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("/api/feedback");
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(String(init?.body))).not.toHaveProperty("authentication");
    expect(await screen.findByText("Feedback sent. Thank you for helping improve the planner.")).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toHaveValue("");
  });

  it("preserves the message after a temporary server failure", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 502, json: async () => ({ error: "safe" }) } as Response);
    render(<FeedbackForm language="en" />);
    const message = screen.getByLabelText("Message");
    fireEvent.change(message, { target: { value: "Course data appears to be outdated." } });
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    expect(await screen.findByText(/message is preserved/i)).toBeInTheDocument();
    expect(message).toHaveValue("Course data appears to be outdated.");
  });
});
