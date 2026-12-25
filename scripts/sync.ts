import { syncInventory } from "../src/lib/sync";
import { loadLatestSnapshot } from "../src/lib/store";

async function main() {
  const latest = await loadLatestSnapshot();
  const steamId = process.env.STEAM_ID64 ?? latest?.steamId;
  const currency = process.env.PRICE_CURRENCY ?? latest?.currency;
  const snapshot = await syncInventory(steamId, currency);

  console.log(`Synced ${snapshot.holdings.length} holdings`);
  console.log(`Total value: ${snapshot.totalValue} ${snapshot.currency}`);

  if (snapshot.warnings.length > 0) {
    console.log("Warnings:");
    for (const warning of snapshot.warnings) {
      console.log(`- ${warning}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
