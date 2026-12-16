import { useSyncExternalStore } from 'react';
import { getEngine } from '../processing/engine';

/** { mode: 'detecting'|'worker'|'main', reason, support, concurrency, memoryBudget } */
export function useEngineInfo() {
  const engine = getEngine();
  return useSyncExternalStore(engine.subscribe, engine.getInfo, engine.getInfo);
}
