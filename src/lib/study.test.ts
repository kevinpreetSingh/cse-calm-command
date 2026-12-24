import {expect,it} from "vitest";
import {elapsedFocusSeconds} from "./study";
it("logs elapsed focus rather than planned or break time", () => {
  expect(elapsedFocusSeconds(1500,1440)).toBe(60);
  expect(elapsedFocusSeconds(1500,0)).toBe(1500);
  expect(() => elapsedFocusSeconds(1500,1600)).toThrow();
});
