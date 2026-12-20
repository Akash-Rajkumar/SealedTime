import { SealedTimeClient } from '@sealedtime/contracts';
import { flags } from './flags';

export const apiClient = new SealedTimeClient({
  baseUrl: flags.apiUrl,
});
