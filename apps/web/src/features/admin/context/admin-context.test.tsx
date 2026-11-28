import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminDataProvider, useAdminData } from "./admin-context";

function FixtureBoundaryProbe() {
  const context = useAdminData();
  return (
    <>
      <output data-testid="chapter-state-present">
        {String("chapters" in context || "getChapters" in context)}
      </output>
      <output data-testid="work-state-present">
        {String("works" in context)}
      </output>
      <output data-testid="moderation-preview-present">
        {String(
          "comments" in context ||
            "reports" in context ||
            "hideComment" in context ||
            "resolveRelatedReports" in context,
        )}
      </output>
      <output data-testid="work-actions-present">
        {String("createWork" in context || "resetToFixtures" in context)}
      </output>
    </>
  );
}

describe("admin fixture state", () => {
  it("excludes Chapter state and Work replacement state from the fixture context", () => {
    render(
      <AdminDataProvider>
        <FixtureBoundaryProbe />
      </AdminDataProvider>,
    );
    expect(screen.getByTestId("chapter-state-present")).toHaveTextContent(
      "false",
    );
    expect(screen.getByTestId("work-state-present")).toHaveTextContent("false");
    expect(screen.getByTestId("moderation-preview-present")).toHaveTextContent(
      "false",
    );
    expect(screen.getByTestId("work-actions-present")).toHaveTextContent(
      "false",
    );
  });
});
