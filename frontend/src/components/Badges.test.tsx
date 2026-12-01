import { render, screen } from "@testing-library/react";
import { FollowUpBadge, LateBadge, StageBadge, StatusBadge } from "./Badges";

test("a stage badge shows the stage's name on its color", () => {
  render(<StageBadge stage="Won" />);
  const badge = screen.getByText("Won");
  expect(badge).toHaveStyle({ background: "#0A0A0A", color: "#FFFFFF" });
});

test("a status badge names the status", () => {
  render(<StatusBadge status="customer" />);
  expect(screen.getByText("Customer")).toBeInTheDocument();
});

test("late carries a word, not just a color", () => {
  render(<LateBadge />);
  expect(screen.getByText("Late")).toBeInTheDocument();
});

test("follow-up badges say overdue, coming up or done", () => {
  const { rerender } = render(
    <FollowUpBadge date="2026-11-20" state="overdue" />,
  );
  expect(screen.getByText("20 Nov 2026 · Overdue")).toBeInTheDocument();
  rerender(<FollowUpBadge date="2026-12-01" state="coming_up" />);
  expect(screen.getByText("Follow up 1 Dec 2026")).toBeInTheDocument();
  rerender(<FollowUpBadge date="2026-11-01" state="done" />);
  expect(screen.getByText("Done:")).toBeInTheDocument();
});
