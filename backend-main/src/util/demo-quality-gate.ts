// DÉMONSTRATION : NE PAS FUSIONNER.
// Ce fichier est ajouté exprès sans aucun test. La couverture du nouveau code (M9) passe sous
// le seuil de 60 % du contrat, et le Quality Gate doit refuser la fusion (énoncé, 5.1).
// Il n'est utilisé nulle part dans l'application.

export function resumerDuree(minutes: number): string {
  if (minutes < 0) {
    return "durée invalide"
  }
  if (minutes === 0) {
    return "aucune durée"
  }
  const jours = Math.floor(minutes / 1440)
  const heures = Math.floor((minutes % 1440) / 60)
  const reste = minutes % 60
  const parties: string[] = []
  if (jours > 0) {
    parties.push(`${jours} j`)
  }
  if (heures > 0) {
    parties.push(`${heures} h`)
  }
  if (reste > 0) {
    parties.push(`${reste} min`)
  }
  return parties.join(" ")
}

export function qualifierAvancement(pourcentage: number): string {
  if (pourcentage < 0) {
    return "invalide"
  }
  if (pourcentage === 0) {
    return "non commencé"
  }
  if (pourcentage < 25) {
    return "débuté"
  }
  if (pourcentage < 50) {
    return "en cours"
  }
  if (pourcentage < 75) {
    return "avancé"
  }
  if (pourcentage < 100) {
    return "presque terminé"
  }
  return "terminé"
}

export function compterMots(texte: string): number {
  const propre = texte.trim()
  if (propre.length === 0) {
    return 0
  }
  const mots = propre.split(" ")
  const pleins = mots.filter((mot) => mot.length > 0)
  return pleins.length
}
