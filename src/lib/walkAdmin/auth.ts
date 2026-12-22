// One password (WALKS_ADMIN_PASSWORD) guards /walks/admin. The cookie holds an expiry signed with it,
// so changing the password signs everyone out. Without the variable the page stays locked.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "walks_admin", DAYS = 60;
const secret = () => {
  const p = process.env.WALKS_ADMIN_PASSWORD ?? "";
  return p.length >= 12 ? p : null; // short passwords are refused: the login form is on the open web
};
const mac = (key: string, text: string) => createHmac("sha256", key).update(text).digest();
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

export const configured = () => secret() !== null;

export async function isAdmin(): Promise<boolean> {
  const key = secret(), [exp, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!key || !exp || !sig || !(Number(exp) > Date.now())) return false;
  return same(Buffer.from(sig, "hex"), mac(key, `walks-admin:${exp}`));
}

export async function signIn(password: string): Promise<boolean> {
  const key = secret();
  await new Promise((r) => setTimeout(r, 600)); // slows guessing
  if (!key || !same(mac("compare", password), mac("compare", key))) return false;
  const exp = Date.now() + DAYS * 86400_000;
  (await cookies()).set(COOKIE, `${exp}.${mac(key, `walks-admin:${exp}`).toString("hex")}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/walks/admin", expires: exp,
  });
  return true;
}

export async function signOut() {
  (await cookies()).set(COOKIE, "", { path: "/walks/admin", maxAge: 0 });
}

export const denied = () => Response.json({ error: "Please sign in again." }, { status: 401 });
