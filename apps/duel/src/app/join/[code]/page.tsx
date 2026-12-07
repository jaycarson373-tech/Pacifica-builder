import { notFound, redirect } from "next/navigation";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[\w-]{6,64}$/.test(code)) notFound();
  const d = await store().getByInvite(code);
  if (!d) notFound();
  redirect(`/d/${d.id}?invite=${encodeURIComponent(code)}`);
}
