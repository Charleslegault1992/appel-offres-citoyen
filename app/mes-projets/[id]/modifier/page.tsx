import { notFound, redirect } from "next/navigation";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { obtenirProjetModifiable } from "@/lib/services/projet";
import { projetIdSchema } from "@/lib/validation/projets";
import FormulaireProjet from "@/app/projets/nouveau/FormulaireProjet";
import { modifierProjetAction } from "./actions";

export default async function ModifierProjetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const resultat = projetIdSchema.safeParse(id);

  if (!resultat.success) notFound();

  const utilisateur = await obtenirUtilisateurCourant();

  if (!utilisateur) redirect("/inscription/choix-role");

  if (utilisateur.role !== "CITIZEN") notFound();

  const projet = await obtenirProjetModifiable(utilisateur.id, resultat.data);

  if (!projet) notFound();

  const action = modifierProjetAction.bind(null, projet.id);

  return (
    <main>
      <h1>Modifier mon projet</h1>

      <FormulaireProjet action={action} projet={projet} />
    </main>
  );
}
