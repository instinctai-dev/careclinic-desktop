import type { Role } from '../shared/types';
import type { RepoConfig } from './db/repository';

export interface EntityDef extends RepoConfig {
  /** Roles allowed per action. Anything missing is denied. */
  access: { read: Role[]; write: Role[]; delete: Role[] };
}

const need = (v: unknown, label: string) => {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`${label} is required`);
};

/**
 * Entity registry. Every table the renderer may touch through the generic db:* IPC channels
 * must be registered here. Add your own entities in your fork. Auth tables (users) are NOT
 * exposed this way; they have dedicated, admin-only channels.
 */
export const entities: Record<string, EntityDef> = {
  items: {
    table: 'items',
    columns: ['name', 'category', 'price', 'stock', 'status', 'notes'],
    searchable: ['name', 'category', 'notes'],
    sortable: ['name', 'category', 'price', 'stock', 'status'],
    access: { read: ['admin', 'manager', 'user'], write: ['admin', 'manager'], delete: ['admin'] },
    validate(d, mode) {
      if (mode === 'create' || 'name' in d) need(d.name, 'name');
      if ('price' in d && !(Number(d.price) >= 0)) throw new Error('price must be 0 or more');
      if ('stock' in d && !Number.isInteger(Number(d.stock))) throw new Error('stock must be a whole number');
    }
  }
};
