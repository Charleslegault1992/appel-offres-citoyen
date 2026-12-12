import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { lirePanier } from "@/lib/services/panier";
import BoutonPayer from "./BoutonPayer";
import LigneDuPanier from "./LigneDuPanier";

export const dynamic = "force-dynamic";

const cad = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });
const dollars = (cents: number) => cad.format(cents / 100);

/**
 * L2-A5 : panier persistant, lu dans la base pour l'utilisateur de la session.
 * Il survit à un rechargement et à un changement de navigateur.
 * Les prix, la TPS, la TVQ et le total sont recalculés par le serveur (UC-08, RM-04, CA-05).
 */
export default async function PanierPage() {
  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur) redirect("/inscription/choix-role");

  if (utilisateur.role !== "CONTRACTOR") {
    return (
      <main>
        <h1>Panier</h1>
        <p>Le panier est réservé aux entrepreneurs, qui achètent des crédits de soumission.</p>
        <Link href="/projets">Voir les projets</Link>
      </main>
    );
  }

  const panier = await lirePanier(utilisateur.id);

  if (panier.lignes.length === 0) {
    return (
      <main>
        <h1>Panier</h1>
        <div className="card panier-recap">
          <p>Votre panier est vide.</p>
          <Link href="/tarifs" className="tarif-cta">Voir les tarifs</Link>
        </div>
      </main>
    );
  }

  const { taxes } = panier;
  const blocage = panier.contientIndisponible
    ? "Un produit de votre panier n'est plus offert. Retirez-le pour payer."
    : panier.contientAbonnement
      ? "L'abonnement Pro n'est pas encore disponible au paiement. Retirez-le du panier pour payer vos crédits."
      : null;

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
              <th><span className="visually-hidden">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {panier.lignes.map((ligne) => (
              <LigneDuPanier
                key={`${ligne.code}-${ligne.quantite}`}
                code={ligne.code}
                nom={ligne.nom}
                quantite={ligne.quantite}
                quantiteMax={ligne.quantiteMax}
                prixUnitaire={
                  ligne.prixUnitaireCents === null
                    ? "Indisponible"
                    : `${dollars(ligne.prixUnitaireCents)}${ligne.mensuel ? " / mois" : ""}`
                }
                sousTotal={dollars(ligne.sousTotalCents)}
              />
            ))}
          </tbody>
        </table>

        <dl className="panier-taxes">
          <div>
            <dt>Sous-total</dt>
            <dd>{dollars(taxes.subtotalCents)}</dd>
          </div>
          <div>
            <dt>TPS (5&nbsp;%)</dt>
            <dd>{dollars(taxes.gstCents)}</dd>
          </div>
          <div>
            <dt>TVQ (9,975&nbsp;%)</dt>
            <dd>{dollars(taxes.qstCents)}</dd>
          </div>
          <div className="panier-total">
            <dt>Total</dt>
            <dd>{dollars(taxes.totalCents)}</dd>
          </div>
        </dl>

        {blocage && <p role="alert" className="panier-erreur">{blocage}</p>}

        <div className="panier-actions">
          <Link href="/tarifs" className="panier-retour">← Continuer mes achats</Link>
          <BoutonPayer label={`Payer ${dollars(taxes.totalCents)}`} bloque={blocage !== null} />
        </div>
      </div>
    </main>
  );
}
