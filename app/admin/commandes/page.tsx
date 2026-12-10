import Link from "next/link";
import { notFound } from "next/navigation";
import { lireCommandes, obtenirAdmin } from "@/lib/services/admin";
import { libelleStatutCommande } from "@/lib/services/regles-compte";

const dollarsCanadiens = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });
const dateHeure = new Intl.DateTimeFormat("fr-CA", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Toronto",
});

/**
 * L2-A8, page d'administration 2 : commandes et statut de paiement (lecture seule).
 * Critère A7, ENF-06 : le rôle ADMIN est vérifié ici, sur le serveur.
 * Le statut PAID n'est posé que par le webhook Stripe signé (RM-05) : cette page ne le modifie pas.
 */
export default async function AdminCommandesPage() {
  if (!(await obtenirAdmin())) notFound();

  const commandes = await lireCommandes();

  return (
    <main style={{ padding: "2rem", display: "grid", gap: "1rem" }}>
      <p>
        <Link href="/compte">← Mon compte</Link> · <Link href="/admin/profils">Profils RBQ</Link>
      </p>
      <h1>Commandes</h1>
      <p>Les 100 commandes les plus récentes. Le statut « Payée » vient seulement de la confirmation de Stripe.</p>

      {commandes.length === 0 ? (
        <p>Aucune commande.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Créée le</th>
              <th scope="col">Entrepreneur</th>
              <th scope="col">Produit</th>
              <th scope="col">Total</th>
              <th scope="col">Statut</th>
              <th scope="col">Payée le</th>
            </tr>
          </thead>
          <tbody>
            {commandes.map((commande) => (
              <tr key={commande.id}>
                <td>{dateHeure.format(commande.createdAt)}</td>
                <td>
                  {commande.contractor.name}
                  <br />
                  <small>{commande.contractor.email}</small>
                </td>
                <td>
                  {commande.items.map((ligne) => `${ligne.productNameSnapshot} × ${ligne.quantity}`).join(", ")}
                </td>
                <td>{dollarsCanadiens.format(commande.totalCents / 100)}</td>
                <td>{libelleStatutCommande[commande.status]}</td>
                <td>{commande.paidAt ? dateHeure.format(commande.paidAt) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
