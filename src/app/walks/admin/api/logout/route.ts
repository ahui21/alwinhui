import { signOut } from "@/lib/walkAdmin/auth";

export async function POST() {
  await signOut();
  return new Response(null, { status: 303, headers: { Location: "/walks/admin/" } });
}
