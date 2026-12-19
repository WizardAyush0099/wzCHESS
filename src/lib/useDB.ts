import { useSyncExternalStore } from 'react';
import { getDB, subscribeDB } from './db';
import type { DB } from '../types';

/** Subscribe a component to the local-first database. */
export function useDB(): DB {
  return useSyncExternalStore(subscribeDB, getDB, getDB);
}
