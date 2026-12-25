/** A City file grouped on the City's server, loaded once per question asked. */

import { fetchSODA } from '../../utils/api';
import { useLoad, type Loaded } from '../../utils/useLoad';
import type { SODAQueryParams } from '../../types';

export function useCityFile<T>(id: string, params: SODAQueryParams): Loaded<T[]> {
  return useLoad(`${id}${JSON.stringify(params)}`, async () => (await fetchSODA<T>(id, params)).data);
}
