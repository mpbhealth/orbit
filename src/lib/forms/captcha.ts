import { createHmac, timingSafeEqual } from "node:crypto";

const TTL_MS = 30 * 60 * 1000;

function secret(): string {
  return (
    process.env.MAIL_TOKEN_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "orbit-form-captcha-dev"
  );
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createFormCaptcha(): { prompt: string; token: string } {
  const a = 2 + Math.floor(Math.random() * 8);
  const b = 2 + Math.floor(Math.random() * 8);
  const exp = Date.now() + TTL_MS;
  const payload = `${a + b}:${exp}`;
  return {
    prompt: `What is ${a} + ${b}?`,
    token: `${sign(payload)}.${payload}`,
  };
}

export function verifyFormCaptcha(token: string | undefined, answer: unknown): boolean {
  if (!token || typeof token !== "string") return false;
  const dot = token.indexOf(".");
  if (dot === -1) return false;
  const given = token.slice(0, dot);
  const payload = token.slice(dot + 1);
  const expected = sign(payload);
  const givenBuf = Buffer.from(given);
  const expectedBuf = Buffer.from(expected);
  if (givenBuf.length !== expectedBuf.length || !timingSafeEqual(givenBuf, expectedBuf)) {
    return false;
  }
  const [sum, exp] = payload.split(":");
  if (!sum || !exp || Date.now() > Number(exp)) return false;
  return String(answer).trim() === sum;
}
