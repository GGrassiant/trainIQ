import { TRAINIQ_API_URL } from './trainingOverview';
import type {
  PhilosophyRead,
  PhilosophySave,
  TrainingTargets,
} from '@trainiq/training-philosophy';

const url = `${TRAINIQ_API_URL}/api/training-philosophy`;

export async function readTrainingPhilosophy(
  signal: AbortSignal,
): Promise<PhilosophyRead> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Training targets unavailable');
  return response.json();
}

export async function saveTrainingPhilosophy(
  targets: TrainingTargets,
): Promise<PhilosophySave> {
  const response = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(targets),
  });
  if (!response.ok && response.status !== 422) {
    throw new Error('Training targets unavailable');
  }
  return response.json();
}
