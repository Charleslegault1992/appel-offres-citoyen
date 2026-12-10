"use client";

import { useActionState } from "react";
import { deciderProfilAction } from "./actions";

export function BoutonsDecision({ profileId, rbqNumber, entrepreneur }: { profileId: string; rbqNumber: string; entrepreneur: string }) {
  const [etat, action, enCours] = useActionState(deciderProfilAction, null);

  return (
    <form
      action={action}
      onSubmit={(evenement) => {
        // Le bouton cliqué envoie name="decision" : on demande confirmation avant un refus.
        const bouton = (evenement.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (bouton?.value === "REFUSER" && !window.confirm(`Refuser le profil RBQ de ${entrepreneur} ?`)) {
          evenement.preventDefault();
        }
      }}
      style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}
    >
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="rbqNumber" value={rbqNumber} />
      <button type="submit" name="decision" value="VERIFIER" disabled={enCours}>
        Vérifier
      </button>
      <button type="submit" name="decision" value="REFUSER" disabled={enCours}>
        Refuser
      </button>
      {etat?.erreur && (
        <p role="alert" style={{ color: "#b91c1c", margin: 0 }}>
          {etat.erreur}
        </p>
      )}
    </form>
  );
}
