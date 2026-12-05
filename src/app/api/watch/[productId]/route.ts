import { z } from "zod";
import { currentUser, repo } from "@/lib/repo";

const Patch = z.object({
  targetPrice: z.number().positive().max(10_000_000).nullable().optional(),
  notifyOnDrop: z.boolean().optional(),
  notifyOnFake: z.boolean().optional(),
});

export async function PATCH(req: Request, ctx: RouteContext<"/api/watch/[productId]">) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Giriş yapın." }, { status: 401 });
  const { productId } = await ctx.params;
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Geçersiz değer." }, { status: 400 });
  await repo.updateWatch(user.id, productId, parsed.data);
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/watch/[productId]">) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Giriş yapın." }, { status: 401 });
  const { productId } = await ctx.params;
  await repo.untrack(user.id, productId);
  return Response.json({ ok: true });
}
