import { describe, expect, it } from "vitest";
import { healthPayload } from "@/lib/health";

describe("healthPayload", () => {
  it("returns roll number, problem 2 and the first 7 characters of the commit", () => {
    const payload = healthPayload({
      ROLL_NO: "22BCE1234",
      VERCEL_GIT_COMMIT_SHA: "abcdef1234567890abcdef1234567890abcdef12",
    });

    expect(payload).toEqual({
      roll_no: "22BCE1234",
      problem: 2,
      commit: "abcdef1",
    });
  });

  it("returns empty strings when the environment variables are missing", () => {
    expect(healthPayload({})).toEqual({
      roll_no: "",
      problem: 2,
      commit: "",
    });
  });
});
