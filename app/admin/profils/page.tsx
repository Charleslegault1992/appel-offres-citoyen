import Link from "next/link";
import { notFound } from "next/navigation";
import { lireProfilsEnAttente, obtenirAdmin } from "@/lib/services/admin";
import { BoutonsDecision } from "./BoutonsDecision";

const dateCourte = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeZone: "America/Toronto" });

/**
 * L2-A8, page d'administration 1 : vérification des profils RBQ (RM-01, US-05).
 * Critère A7, ENF-06 : le rôle ADMIN est vérifié ici, sur le serveur. Un autre utilisateur
 * reçoit une page 404, comme si la page n'existait pas.
 */
export default async function AdminProfilsPage() {
  if (!(await obtenirAdmin())) notFound();

  const profils = await lireProfilsEnAttente();

  return (
    <main style={{ padding: "2rem", display: "grid", gap: "1rem" }}>
      <p>
        <Link href="/compte">← Mon compte</Link> · <Link href="/admin/commandes">Commandes</Link>
      </p>
      <h1>Profils RBQ à vérifier</h1>
      <p>
        Vérifiez chaque numéro dans le registre de la Régie du bâtiment du Québec avant de l&apos;accepter.
        Un entrepreneur ne peut pas soumissionner tant que son profil n&apos;est pas vérifié.
      </p>

      {profils.length === 0 ? (
        <p>Aucun profil en attente.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Entrepreneur</th>
              <th scope="col">Numéro RBQ</th>
              <th scope="col">Spécialité</th>
              <th scope="col">Région</th>
              <th scope="col">Inscrit le</th>
              <th scope="col">Décision</th>
            </tr>
          </thead>
          <tbody>
            {profils.map((profil) => (
              <tr key={profil.id}>
                <td>
                  {profil.user.name}
                  <br />
                  <small>{profil.user.email}</small>
                </td>
                <td>{profil.rbqNumber}</td>
                <td>{profil.specialty}</td>
                <td>{profil.user.region || "—"}</td>
                <td>{dateCourte.format(profil.user.createdAt)}</td>
                <td>
                  <BoutonsDecision profileId={profil.id} rbqNumber={profil.rbqNumber} entrepreneur={profil.user.name} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
