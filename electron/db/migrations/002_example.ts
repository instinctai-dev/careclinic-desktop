import type { Migration } from '../migrations';

/** Example business table. Delete or replace in your fork (and remove the "items" entity). */
export const m002: Migration = {
  id: 2,
  name: 'example items table',
  up(db) {
    db.exec(`
      CREATE TABLE items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        price REAL NOT NULL DEFAULT 0,
        stock INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_items_category ON items(category);
    `);
    const ins = db.prepare('INSERT INTO items (name, category, price, stock, status) VALUES (?,?,?,?,?)');
    const seed: [string, string, number, number, string][] = [
      ['Sample product A', 'general', 25, 40, 'active'],
      ['Sample product B', 'general', 12.5, 8, 'active'],
      ['Sample service C', 'services', 80, 0, 'active'],
      ['Sample product D', 'supplies', 6.75, 120, 'inactive']
    ];
    for (const s of seed) ins.run(...s);
  }
};
