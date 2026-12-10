import { notFound } from "next/navigation";
import Link from "next/link";
import { obtenirRecapitulatif } from "@/lib/services/tarifs";
import { recapitulatifSchema } from "@/lib/validation/recapitulatif";
import BoutonPayer from "./BoutonPayer";

export const dynamic = "force-dynamic";

const cad = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

interface PanierPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Page panier — récapitulatif avant redirection vers Stripe Checkout.
 * Affiche sous-total, TPS, TVQ et total (CA-05, US-10).
 * Le bouton « Payer » sera relié à Stripe en L3-B1.
 */
export default async function PanierPage({ searchParams }: PanierPageProps) {
  const resultat = recapitulatifSchema.safeParse(await searchParams);
  if (!resultat.success) {
    return <main><h1>Panier</h1><p>Choix de produit ou quantité invalide.</p><Link href="/tarifs">Retour aux tarifs</Link></main>;
  }

  const recapitulatif = await obtenirRecapitulatif(resultat.data.produit, resultat.data.quantite);
  if (!recapitulatif) notFound();
  const { produit, prix, quantite, taxes } = recapitulatif;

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
          <Link href="/tarifs" className="panier-retour">← Retour aux tarifs</Link>
          <BoutonPayer
            produit={produit.code}
            quantite={quantite}
            label={`Payer ${cad.format(taxes.totalCents / 100)}`}
          />
        </div>
      </div>
    </main>
  );
}
