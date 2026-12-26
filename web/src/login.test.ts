import { expect, it } from "vitest"; import { parseLogin } from "./login";
it("vuelve al paso en que iba, mientras sirva", () => {
  const s = (stage: string, t = 0) => JSON.stringify({ stage, email: "a@x.co", t });
  expect(parseLogin(s("code"), 9 * 60e3)).toEqual({ stage: "code", email: "a@x.co" }); expect(parseLogin(s("code"), 11 * 60e3)).toBeNull();
  expect(parseLogin(s("signup"), 20 * 60e3)?.stage).toBe("signup"); expect(parseLogin(s("signup"), 26 * 60e3)).toBeNull();
  expect([parseLogin(null, 0), parseLogin("{", 0), parseLogin(s("otro"), 0)]).toEqual([null, null, null]);
});
