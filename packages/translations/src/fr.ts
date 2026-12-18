import type { en } from "./en";

export const fr = {
  navigation: {
    today: "Aujourd’hui",
    myWeek: "Ma semaine",
    myProfile: "Mon profil",
    weekPlaceholder: "La planification hebdomadaire arrive bientôt.",
  },
  language: {
    label: "Langue",
    automatic: "Automatique (système)",
    apply: "Appliquer",
    saveError: "Impossible d’enregistrer votre préférence de langue. Réessayez.",
    retry: "Réessayer",
  },
  overview: {
    trainingState: "État de forme",
    recentActivities: "Activités récentes",
    loading: "Chargement des données d’entraînement",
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
    loadValue: "Charge\u00a0: {{value}}",
    detailsUnavailable: "Détails de l’activité indisponibles.",
  },
  activityTypes: {
    WeightTraining: "Musculation",
    Ride: "Vélo",
    VirtualRide: "Vélo virtuel",
    Run: "Course à pied",
  },
} satisfies typeof en;
