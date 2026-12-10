"use client";

import { useActionState } from "react";
import { enregistrerProfilAction, type ChampProfil, type EtatProfil } from "./actions";

const styleErreur = { color: "#b91c1c", margin: "0.25rem 0 0" };

function ErreursChamp({ etat, champ }: { etat: EtatProfil; champ: ChampProfil }) {
  const messages = etat && !etat.succes ? etat.champs?.[champ] : undefined;
  if (!messages?.length) return null;
  return (
    <p id={`erreur-${champ}`} style={styleErreur}>
      {messages.join(" ")}
    </p>
  );
}

export function FormulaireProfil({ initial }: { initial: Record<ChampProfil, string> }) {
  const [etat, action, enCours] = useActionState(enregistrerProfilAction, null);

  // Après une erreur, on réaffiche ce qui a été saisi ; sinon, les valeurs enregistrées.
  const saisi = (champ: ChampProfil) => (etat && !etat.succes ? etat.valeurs[champ] : initial[champ]);
  const enErreur = (champ: ChampProfil) => Boolean(etat && !etat.succes && etat.champs?.[champ]?.length);

  return (
    <form action={action} style={{ display: "grid", gap: "0.75rem", maxWidth: "32rem" }}>
      <label>
        Numéro de licence RBQ
        <input
          name="rbqNumber"
          defaultValue={saisi("rbqNumber")}
          placeholder="1234-5678-01"
          required
          aria-invalid={enErreur("rbqNumber")}
          aria-describedby={enErreur("rbqNumber") ? "erreur-rbqNumber" : undefined}
          style={{ display: "block", width: "100%" }}
        />
        <ErreursChamp etat={etat} champ="rbqNumber" />
      </label>

      <label>
        Spécialité
        <input
          name="specialty"
          defaultValue={saisi("specialty")}
          placeholder="Toiture"
          required
          aria-invalid={enErreur("specialty")}
          aria-describedby={enErreur("specialty") ? "erreur-specialty" : undefined}
          style={{ display: "block", width: "100%" }}
        />
        <ErreursChamp etat={etat} champ="specialty" />
      </label>

      {etat && !etat.succes && etat.erreur && (
        <p role="alert" style={styleErreur}>
          {etat.erreur}
        </p>
      )}
      {etat?.succes && (
        <p role="status" style={{ color: "#15803d", margin: 0 }}>
          Profil enregistré. Un administrateur va vérifier votre numéro RBQ.
        </p>
      )}

      <button type="submit" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Envoyer pour vérification"}
      </button>
    </form>
  );
}
