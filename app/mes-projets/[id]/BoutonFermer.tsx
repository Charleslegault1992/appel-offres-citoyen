"use client";

import { useActionState } from "react";
import { fermerProjetAction } from "./actions";

export function BoutonFermer({ projectId }: { projectId: string }) {
  const [etat, action, enCours] = useActionState(fermerProjetAction, null);

  return (
    <form
      action={action}
      onSubmit={(evenement) => {
        if (
          !window.confirm(
            "Fermer définitivement ce projet ? Il ne pourra plus recevoir de soumissions.",
          )
        ) {
          evenement.preventDefault();
        }
      }}
    >
      <input type="hidden" name="projectId" value={projectId} />

      <button type="submit" disabled={enCours}>
        {enCours ? "Fermeture en cours..." : "Fermer mon projet"}
      </button>

      {etat?.erreur && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          {etat.erreur}
        </p>
      )}
    </form>
  );
}
