import { notFound, redirect } from "next/navigation";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import FormulaireProjet from "./FormulaireProjet";
import { creerProjetAction } from "./actions";

export default async function NouveauProjetPage() {
  const utilisateur = await obtenirUtilisateurCourant();

  if (!utilisateur) {
    redirect("/connexion");
  }

  if (utilisateur.role !== "CITIZEN") {
    notFound();
  }

  return (
    <main>
      <h1>Publier un projet</h1>

      <p>Décrivez les travaux souhaités et indiquez votre budget maximal.</p>

      <FormulaireProjet action={creerProjetAction} />
    </main>
  );
}
