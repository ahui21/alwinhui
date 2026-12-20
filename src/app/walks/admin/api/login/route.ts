import { signIn } from "@/lib/walkAdmin/auth";

export async function POST(req: Request) {
  const ok = await signIn(String((await req.formData()).get("password") ?? ""));
  return new Response(null, { status: 303, headers: { Location: ok ? "/walks/admin/" : "/walks/admin/?wrong=1" } });
}
