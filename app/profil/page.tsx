import { notFound, redirect } from "next/navigation";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { lireProfil } from "@/lib/services/profil";
import { libelleStatutProfil } from "@/lib/services/regles-profil";
import { FormulaireProfil } from "./FormulaireProfil";

/**
 * US-05 : l'entrepreneur remplit son profil et fournit son numéro RBQ.
 * Page privée : proxy.ts exige une session Clerk, et le rôle est vérifié ici (ENF-06).
 */
export default async function ProfilPage() {
  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur) redirect("/inscription/choix-role");
  if (utilisateur.role !== "CONTRACTOR") notFound();

  const profil = await lireProfil(utilisateur.id);

  return (
    <main style={{ padding: "2rem", display: "grid", gap: "1rem" }}>
      <h1>Mon profil d&apos;entrepreneur</h1>

      {!profil && (
        <p>
          Pour déposer des offres, fournissez votre numéro de licence de la Régie du bâtiment du Québec (RBQ).
          Un administrateur le vérifiera avant votre première soumission.
        </p>
      )}

      {profil && (
        <p>
          Statut : <strong>{libelleStatutProfil[profil.status]}</strong>
          {profil.status === "PENDING" && " — vous pourrez soumissionner dès que votre numéro RBQ sera vérifié."}
          {profil.status === "REJECTED" && " — corrigez votre numéro RBQ, puis renvoyez votre profil."}
        </p>
      )}

      {profil?.status === "VERIFIED" ? (
        <dl>
          <dt>Numéro RBQ</dt>
          <dd>{profil.rbqNumber}</dd>
          <dt>Spécialité</dt>
          <dd>{profil.specialty}</dd>
        </dl>
      ) : (
        <FormulaireProfil initial={{ rbqNumber: profil?.rbqNumber ?? "", specialty: profil?.specialty ?? "" }} />
      )}
    </main>
  );
}
