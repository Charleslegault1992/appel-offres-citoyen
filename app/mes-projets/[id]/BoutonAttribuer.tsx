"use client";

import { useActionState } from "react";
import { attribuerOffreAction } from "./actions";

export function BoutonAttribuer({ projectId, bidId, entrepreneur }: { projectId: string; bidId: string; entrepreneur: string }) {
  const [etat, action, enCours] = useActionState(attribuerOffreAction, null);

  return (
    <form
      action={action}
      onSubmit={(evenement) => {
        // L'attribution est définitive : les autres offres seront refusées.
        if (!window.confirm(`Attribuer le projet à ${entrepreneur} ? Les autres offres seront refusées.`)) {
          evenement.preventDefault();
        }
      }}
    >
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="bidId" value={bidId} />
      <button type="submit" disabled={enCours}>
        {enCours ? "Attribution…" : "Attribuer"}
      </button>
      {etat?.erreur && (
        <p role="alert" style={{ color: "#b91c1c", margin: "0.5rem 0 0" }}>
          {etat.erreur}
        </p>
      )}
    </form>
  );
}
