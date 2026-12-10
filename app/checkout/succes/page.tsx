import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { obtenirCommandeParSession } from "@/lib/services/checkout";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";

export const dynamic = "force-dynamic";

const cad = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

const sessionIdSchema = z.string().startsWith("cs_").min(10);

interface SuccesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Page de succès après paiement Stripe Checkout.
 * RM-05 : affiche le récapitulatif en lecture seule.
 * La commande reste PENDING jusqu'à la confirmation par webhook.
 */
export default async function SuccesPage({ searchParams }: SuccesPageProps) {
  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur) redirect("/sign-in");

  const params = await searchParams;
  const parsed = sessionIdSchema.safeParse(params.session_id);

  if (!parsed.success) {
    return (
      <main>
        <h1>Session invalide</h1>
        <p>Aucun identifiant de session valide fourni.</p>
        <Link href="/tarifs">Retour aux tarifs</Link>
      </main>
    );
  }

  const commande = await obtenirCommandeParSession(parsed.data, utilisateur.id);

  if (!commande) {
    return (
      <main>
        <h1>Commande introuvable</h1>
        <p>La session de paiement ne correspond à aucune commande.</p>
        <Link href="/tarifs">Retour aux tarifs</Link>
      </main>
    );
  }

  return (
    <main>
      <h1>Merci pour votre achat&nbsp;!</h1>

      <div className="card">
        <p>
          Votre paiement a été envoyé à Stripe.{" "}
          {commande.status === "PAID"
            ? "Votre commande est confirmée."
            : "Vos crédits seront disponibles dès la confirmation du paiement."}
        </p>

        <h2>Récapitulatif</h2>
        <table className="panier-table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Qté</th>
              <th>Sous-total</th>
            </tr>
          </thead>
          <tbody>
            {commande.items.map((item) => (
              <tr key={item.id}>
                <td>{item.productNameSnapshot}</td>
                <td>{item.quantity}</td>
                <td>{cad.format(item.subtotalCents / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="panier-taxes">
          <div>
            <dt>Sous-total</dt>
            <dd>{cad.format(commande.subtotalCents / 100)}</dd>
          </div>
          <div>
            <dt>TPS (5&nbsp;%)</dt>
            <dd>{cad.format(commande.gstCents / 100)}</dd>
          </div>
          <div>
            <dt>TVQ (9,975&nbsp;%)</dt>
            <dd>{cad.format(commande.qstCents / 100)}</dd>
          </div>
          <div className="panier-total">
            <dt>Total</dt>
            <dd>{cad.format(commande.totalCents / 100)}</dd>
          </div>
        </dl>

        <p className="checkout-statut">
          Statut : <strong>{commande.status === "PAID" ? "Confirmé" : "En attente de confirmation"}</strong>
        </p>
      </div>

      <Link href="/compte">Voir mon compte</Link>
    </main>
  );
}
