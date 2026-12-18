import type { en } from "./en";

export const es = {
  navigation: {
    today: "Hoy",
    myWeek: "Mi semana",
    myProfile: "Mi perfil",
    weekPlaceholder: "La planificación semanal estará disponible pronto.",
  },
  language: {
    label: "Idioma",
    automatic: "Automático (sistema)",
    apply: "Aplicar",
    saveError: "No se pudo guardar tu preferencia de idioma. Inténtalo de nuevo.",
    retry: "Reintentar",
  },
  overview: {
    trainingState: "Estado de forma",
    recentActivities: "Actividades recientes",
    loading: "Cargando datos de entrenamiento",
    empty: "Todavía no hay actividades.",
    loadError: "No se pudieron cargar los datos de entrenamiento.",
  },
  metrics: {
    fitness: "Condición física",
    fatigue: "Fatiga",
    form: "Frescura",
  },
  activity: {
    date: "Fecha",
    name: "Nombre",
    type: "Tipo",
    movingTime: "Tiempo en movimiento",
    load: "Carga",
    loadValue: "Carga: {{value}}",
    detailsUnavailable: "Los detalles de la actividad no están disponibles.",
  },
  activityTypes: {
    WeightTraining: "Entrenamiento de fuerza",
    Ride: "Ciclismo",
    VirtualRide: "Ciclismo virtual",
    Run: "Carrera a pie",
  },
} satisfies typeof en;
