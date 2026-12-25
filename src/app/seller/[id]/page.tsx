import { notFound } from "next/navigation";
import { SellerTrustProfile } from "@/components/seller-trust-profile";
import { SkinCard } from "@/components/skin-card";
import { Panel } from "@/components/primitives";
import { getRepository } from "@/lib/repositories/repository";

export const dynamic = "force-dynamic";

export default async function SellerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repository = getRepository();
  const seller = await repository.getSellerById(id);
  if (!seller) notFound();

  const [listings, trustScoreSnapshots] = await Promise.all([
    repository.getListingsForSeller(seller.id),
    repository.getTrustScoreSnapshots(seller.id),
  ]);

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6">
        <SellerTrustProfile seller={seller} trustScoreSnapshots={trustScoreSnapshots} />
        <Panel>
          <h1 className="text-xl font-semibold text-[#ecfdf5]">Seller listings</h1>
        </Panel>
        <div className="grid gap-4">
          {listings.map((listing) => (
            <SkinCard key={listing.id} listing={listing} />
          ))}
        </div>
      </div>
    </main>
  );
}
