/** En qué paso del registro iba la persona. Si sale a mirar el correo y la página se cierra, vuelve al mismo paso. El código nunca se guarda. */
export type Stage = "email" | "code" | "signup";
const LIFE = { code: 10 * 60e3, signup: 25 * 60e3 }; // lo que dura el código, y la confirmación del correo en el servidor
export function parseLogin(raw: string | null, now: number): { stage: "code" | "signup"; email: string } | null {
  try { const x = JSON.parse(raw ?? "null"); return x && (x.stage === "code" || x.stage === "signup") && typeof x.email === "string" && x.email && now - x.t < LIFE[x.stage as "code"] ? { stage: x.stage, email: x.email } : null; } catch { return null; }
}
export function readLogin() { try { const x = parseLogin(localStorage.getItem("login"), Date.now()); if (!x) clearLogin(); return x; } catch { return null; } }
export function keepLogin(stage: "code" | "signup", email: string) { try { localStorage.setItem("login", JSON.stringify({ stage, email, t: Date.now() })); } catch { /* */ } }
export function clearLogin() { try { localStorage.removeItem("login"); } catch { /* */ } }
