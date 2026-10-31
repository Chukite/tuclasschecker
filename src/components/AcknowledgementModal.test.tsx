import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AcknowledgementModal from "./AcknowledgementModal";

describe("AcknowledgementModal", () => {
  afterEach(() => vi.useRealTimers());

  it("requires five seconds before the user can accept", () => {
    vi.useFakeTimers();
    const onAccept = vi.fn();
    render(<AcknowledgementModal isOpen language="th" onAccept={onAccept} />);

    const accept = screen.getByRole("button", { name: "ยอมรับและดำเนินการต่อ" });
    const agreement = screen.getByRole("checkbox");
    expect(screen.getByRole("link", { name: /ข้อกำหนดการใช้งาน/ })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: /นโยบายความเป็นส่วนตัว/ })).toHaveAttribute("href", "/privacy");
    expect(accept).toBeDisabled();
    expect(agreement).toBeDisabled();
    expect(screen.getByText("กรุณาอ่านอีก 5 วินาที")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(5_000));
    expect(agreement).toBeEnabled();
    expect(accept).toBeDisabled();
    fireEvent.click(agreement);
    expect(accept).toBeEnabled();
    fireEvent.click(accept);
    expect(onAccept).toHaveBeenCalledTimes(1);
  });
});
