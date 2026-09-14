export function humanizeResendError(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: string };
    if (parsed.message) return parsed.message;
  } catch {
    // keep the status fallback
  }
  if (status === 401 || status === 403) return "Orbit email key was rejected by Resend";
  if (status === 422) return "Orbit email could not send. Check the from address on aryx.pro.";
  return `Orbit email failed (${status})`;
}

export async function postResendEmail(
  apiKey: string,
  idempotency: string,
  payload: Record<string, unknown>
): Promise<{ ok: true; id?: string } | { ok: false; reason: string }> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotency.slice(0, 256),
    },
    body: JSON.stringify(payload),
  });

  const raw = await response.text();
  if (!response.ok) {
    return { ok: false, reason: humanizeResendError(response.status, raw) };
  }

  const parsed = (() => {
    try {
      return JSON.parse(raw) as { id?: string };
    } catch {
      return {} as { id?: string };
    }
  })();
  return { ok: true, id: parsed.id };
}
