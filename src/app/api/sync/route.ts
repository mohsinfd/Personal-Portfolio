import { syncInventory } from "@/lib/sync";

type SyncBody = {
  steamId?: string;
  currency?: string;
};

export async function POST(request: Request) {
  const expectedToken = process.env.SYNC_TOKEN;
  const actualToken = request.headers.get("x-sync-token");

  if (expectedToken && actualToken !== expectedToken) {
    return Response.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as SyncBody;
    const snapshot = await syncInventory(body.steamId, body.currency);

    return Response.json({
      ok: true,
      snapshotId: snapshot.id,
      totalValue: snapshot.totalValue,
      holdings: snapshot.holdings.length,
      warnings: snapshot.warnings,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Sync failed.",
      },
      { status: 400 },
    );
  }
}
