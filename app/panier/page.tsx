import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { calculerTaxes } from "@/lib/services/taxes";

export const dynamic = "force-dynamic";

const cad = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

interface PanierPageProps {
  searchParams: Promise<{ produit?: string; quantite?: string }>;
}

/**
 * Page panier — récapitulatif avant redirection vers Stripe Checkout.
 * Affiche sous-total, TPS, TVQ et total (CA-05, US-10).
 * Le bouton « Payer » sera relié à Stripe en L3-B1.
 */
export default async function PanierPage({ searchParams }: PanierPageProps) {
  const params = await searchParams;
  const codeProduit = params.produit;
  const quantite = Math.max(1, parseInt(params.quantite ?? "1", 10) || 1);

  if (!codeProduit) {
    notFound();
  }

  const produit = await prisma.product.findUnique({
    where: { code: codeProduit },
    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      prices: {
        where: { active: true },
        orderBy: { amountCents: "asc" },
        take: 1,
        select: { id: true, amountCents: true, currency: true, interval: true },
      },
    },
  });

  if (!produit || produit.prices.length === 0) {
    notFound();
  }

  const prix = produit.prices[0];
  const ligneCents = prix.amountCents * quantite;
  const taxes = calculerTaxes(ligneCents);

  return (
    <main>
      <h1>Panier</h1>

      <div className="card panier-recap">
        <table className="panier-table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Qté</th>
              <th>Prix unitaire</th>
              <th>Sous-total</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{produit.name}</td>
              <td>{quantite}</td>
              <td>
                {cad.format(prix.amountCents / 100)}
                {prix.interval === "MONTH" ? " / mois" : ""}
              </td>
              <td>{cad.format(taxes.subtotalCents / 100)}</td>
            </tr>
          </tbody>
        </table>

        <dl className="panier-taxes">
          <div>
            <dt>Sous-total</dt>
            <dd>{cad.format(taxes.subtotalCents / 100)}</dd>
          </div>
          <div>
            <dt>TPS (5&nbsp;%)</dt>
            <dd>{cad.format(taxes.gstCents / 100)}</dd>
          </div>
          <div>
            <dt>TVQ (9,975&nbsp;%)</dt>
            <dd>{cad.format(taxes.qstCents / 100)}</dd>
          </div>
          <div className="panier-total">
            <dt>Total</dt>
            <dd>
              {cad.format(taxes.totalCents / 100)}
              {prix.interval === "MONTH" ? " / mois" : ""}
            </dd>
          </div>
        </dl>

        <div className="panier-actions">
          <a href="/tarifs" className="panier-retour">← Retour aux tarifs</a>
          {/* Le bouton Payer redirigera vers Stripe Checkout en L3-B1 */}
          <button className="panier-payer" disabled>
            Payer {cad.format(taxes.totalCents / 100)}
          </button>
        </div>
      </div>
    </main>
  );
}
