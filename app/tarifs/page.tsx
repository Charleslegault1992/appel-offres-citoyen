import Link from "next/link";
import { listerTarifsAvecTaxes } from "@/lib/services/tarifs";

export const dynamic = "force-dynamic";

const cad = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

/**
 * Page des tarifs — compare le crédit unitaire et l'abonnement Pro
 * avec TPS, TVQ et total calculés côté serveur (RM-04, CA-05, US-10).
 */
export default async function TarifsPage() {
  const tarifs = await listerTarifsAvecTaxes();

  return (
    <main>
      <h1>Tarifs</h1>
      <p>
        Le citoyen publie et compare gratuitement. L&apos;entrepreneur choisit
        un crédit à l&apos;unité ou l&apos;abonnement Pro.
      </p>

      {tarifs.length === 0 && <p>Aucun tarif disponible pour le moment.</p>}
      <ul className="cards">
        {tarifs.map((t) => (
          <li className="card" key={t.id}>
            <h2>{t.name}</h2>
            <p className="tarif-description">
              {t.code === "BID_CREDIT"
                ? "1 crédit = 1 soumission"
                : "10 crédits par mois (~3 $/crédit)"}
            </p>

            <table className="tarif-table">
              <tbody>
                <tr>
                  <td>Sous-total</td>
                  <td className="tarif-montant">{cad.format(t.taxes.subtotalCents / 100)}</td>
                </tr>
                <tr>
                  <td>TPS (5&nbsp;%)</td>
                  <td className="tarif-montant">{cad.format(t.taxes.gstCents / 100)}</td>
                </tr>
                <tr>
                  <td>TVQ (9,975&nbsp;%)</td>
                  <td className="tarif-montant">{cad.format(t.taxes.qstCents / 100)}</td>
                </tr>
                <tr className="tarif-total">
                  <td>Total</td>
                  <td className="tarif-montant">
                    {cad.format(t.taxes.totalCents / 100)}
                    {t.price.interval === "MONTH" ? " / mois" : ""}
                  </td>
                </tr>
              </tbody>
            </table>

            <Link href={`/panier?produit=${encodeURIComponent(t.code)}`} className="tarif-cta">
              {t.code === "BID_CREDIT" ? "Acheter un crédit" : "S’abonner à Pro"}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
