// persistence/ — capa de datos local-first, aislada tras SaveRepository.
export type { SaveRepository } from './types';
export { createIndexedDbRepository } from './indexedDbRepository';
