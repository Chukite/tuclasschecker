import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AcknowledgementModal from "./AcknowledgementModal";

describe("AcknowledgementModal", () => {
  afterEach(() => vi.useRealTimers());

  it("requires five seconds before the user can accept", () => {
    vi.useFakeTimers();
    const onAccept = vi.fn();
    render(<AcknowledgementModal isOpen language="th" onAccept={onAccept} />);

    const accept = screen.getByRole("button", { name: "รับทราบและยอมรับ" });
    expect(accept).toBeDisabled();
    expect(screen.getByText("กรุณาอ่านอีก 5 วินาที")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(5_000));
    expect(accept).toBeEnabled();
    fireEvent.click(accept);
    expect(onAccept).toHaveBeenCalledTimes(1);
  });
});
