import type { SolvingMethod } from './types';
// A documented shared family does not establish a validated method-specific route.
export const collectionRoutes = [
  { methodId: 'cfop', stageId: 'cfop-oll', familyId: 'oll', prerequisite: 'F2L solved; yellow U, white D.' },
  { methodId: 'cfop', stageId: 'cfop-pll', familyId: 'pll', prerequisite: 'F2L solved and last layer oriented; yellow U, white D.' },
] as const;
export function stageCollections(method: SolvingMethod, stageId: string) {
  return collectionRoutes.filter(route => route.methodId === method.id && route.stageId === stageId);
}
