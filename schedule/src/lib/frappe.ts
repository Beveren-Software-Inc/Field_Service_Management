export function csrfToken(): string {
  return (window as unknown as { csrf_token?: string }).csrf_token || "";
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
}

export function readFrappeError(raw: string): string {
  try {
    const data = JSON.parse(raw);
    const server = data._server_messages;
    if (server) {
      const list = typeof server === "string" ? JSON.parse(server) : server;
      if (Array.isArray(list) && list[0]) {
        const first = typeof list[0] === "string" ? JSON.parse(list[0]) : list[0];
        if (first?.message) return stripHtml(String(first.message));
      }
    }
    if (typeof data.exception === "string" && data.exception) {
      const message = data.exception.split(":").slice(1).join(":").trim();
      return stripHtml(message || data.exception);
    }
    if (typeof data.message === "string") return stripHtml(data.message);
  } catch {
    // The body was not JSON.
  }
  const text = stripHtml(raw);
  return text.slice(0, 500) || "The request failed";
}

export async function callMethod<T>(method: string, args: Record<string, unknown> = {}, post = false): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Frappe-CSRF-Token": csrfToken(),
  };
  let url = `/api/method/${method}`;
  const init: RequestInit = { headers, credentials: "include" };
  if (post) {
    headers["Content-Type"] = "application/json";
    init.method = "POST";
    init.body = JSON.stringify(args);
  } else {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(args)) {
      if (value === undefined || value === null || value === "") continue;
      query.set(key, typeof value === "string" ? value : JSON.stringify(value));
    }
    const suffix = query.toString();
    if (suffix) url += `?${suffix}`;
  }
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(readFrappeError(await response.text()));
  }
  const json = await response.json();
  return json.message as T;
}
