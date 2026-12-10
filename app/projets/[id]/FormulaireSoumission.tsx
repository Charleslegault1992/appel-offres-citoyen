"use client";

import { useActionState } from "react";
import { deposerSoumissionAction, type ChampSoumission, type EtatSoumission } from "./actions";

const styleErreur = { color: "#b91c1c", margin: "0.25rem 0 0" };

function ErreursChamp({ etat, champ }: { etat: EtatSoumission; champ: ChampSoumission }) {
  const messages = etat && !etat.succes ? etat.champs?.[champ] : undefined;
  if (!messages?.length) return null;
  return (
    <p id={`erreur-${champ}`} style={styleErreur}>
      {messages.join(" ")}
    </p>
  );
}

export function FormulaireSoumission({ projectId, budget }: { projectId: string; budget: string }) {
  const [etat, action, enCours] = useActionState(deposerSoumissionAction, null);

  if (etat?.succes) {
    return (
      <p role="status" style={{ color: "#15803d" }}>
        Votre offre a été déposée. Un crédit a été utilisé.
      </p>
    );
  }

  const saisi = (champ: ChampSoumission) => (etat && !etat.succes ? etat.valeurs[champ] : "");
  const enErreur = (champ: ChampSoumission) => Boolean(etat && !etat.succes && etat.champs?.[champ]?.length);

  return (
    <form
      action={action}
      onSubmit={(evenement) => {
        // Le dépôt consomme un crédit : on demande une confirmation.
        if (!window.confirm("Déposer cette offre ? Un crédit sera utilisé.")) {
          evenement.preventDefault();
        }
      }}
      style={{ display: "grid", gap: "0.75rem", maxWidth: "32rem" }}
    >
      <input type="hidden" name="projectId" value={projectId} />

      {/* RM-13 : le budget est rappelé avant que l'entrepreneur utilise son crédit. */}
      <p style={{ margin: 0 }}>
        Budget maximal du citoyen : <strong>{budget}</strong>, taxes comprises. Une offre plus élevée sera refusée
        sans utiliser de crédit.
      </p>

      <label>
        Prix total de l&apos;offre ($, taxes comprises)
        <input
          name="montant"
          defaultValue={saisi("montant")}
          inputMode="decimal"
          placeholder="17500,00"
          required
          aria-invalid={enErreur("montant")}
          aria-describedby={enErreur("montant") ? "erreur-montant" : undefined}
          style={{ display: "block", width: "100%" }}
        />
        <ErreursChamp etat={etat} champ="montant" />
      </label>

      <label>
        Disponibilités
        <input
          name="availability"
          defaultValue={saisi("availability")}
          placeholder="Dès janvier"
          required
          aria-invalid={enErreur("availability")}
          aria-describedby={enErreur("availability") ? "erreur-availability" : undefined}
          style={{ display: "block", width: "100%" }}
        />
        <ErreursChamp etat={etat} champ="availability" />
      </label>

      <label>
        Conditions (facultatif)
        <textarea
          name="conditions"
          defaultValue={saisi("conditions")}
          rows={3}
          aria-invalid={enErreur("conditions")}
          aria-describedby={enErreur("conditions") ? "erreur-conditions" : undefined}
          style={{ display: "block", width: "100%" }}
        />
        <ErreursChamp etat={etat} champ="conditions" />
      </label>

      {etat && !etat.succes && etat.erreur && (
        <p role="alert" style={styleErreur}>
          {etat.erreur}
        </p>
      )}

      <button type="submit" disabled={enCours}>
        {enCours ? "Dépôt en cours…" : "Déposer mon offre (1 crédit)"}
      </button>
    </form>
  );
}
