export class ApiError extends Error { constructor(m: string, public status: number) { super(m); } }
export async function call<T = any>(method: string, url: string, body?: unknown, ms = 20000): Promise<T> {
  let r: Response;
  try {
    r = await fetch("/api/" + url, { method, credentials: "same-origin", signal: AbortSignal.timeout(ms),
      headers: { "Content-Type": "application/json", "X-CSRFToken": document.cookie.match(/csrftoken=([^;]+)/)?.[1] ?? "" }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError("Sin conexión. Intenta de nuevo cuando tengas datos.", 0); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(d.error ?? "Algo falló en el servidor. Intenta de nuevo.", r.status);
  return d;
}
