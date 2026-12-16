import type { en } from "./en";

export const fr = {
  overview: {
    trainingState: "État de forme",
    recentActivities: "Activités récentes",
    empty: "Aucune activité pour le moment.",
    loadError: "Impossible de charger les données d’entraînement.",
  },
  metrics: {
    fitness: "Condition physique",
    fatigue: "Fatigue",
    form: "Fraîcheur",
  },
  activity: {
    date: "Date",
    name: "Nom",
    type: "Type",
    movingTime: "Temps en mouvement",
    load: "Charge",
    detailsUnavailable: "Détails de l’activité indisponibles.",
  },
  activityTypes: {
    WeightTraining: "Musculation",
    Ride: "Vélo",
    VirtualRide: "Vélo virtuel",
    Run: "Course à pied",
  },
} satisfies typeof en;
