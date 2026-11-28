import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { runMigrations } from '../electron/db/migrations';
import { Repository } from '../electron/db/repository';
import { entities } from '../electron/entities';
import { hashPassword, login, seedAdmin } from '../electron/auth';

const fresh = () => { const db = new Database(':memory:'); db.pragma('foreign_keys = ON'); runMigrations(db); return db; };

describe('migrations', () => {
  it('apply once and are idempotent', () => {
    const db = new Database(':memory:');
    expect(runMigrations(db)).toEqual([1, 2]);
    expect(runMigrations(db)).toEqual([]);
  });
});

describe('repository', () => {
  it('lists with search, sort and paging; ignores unknown columns', () => {
    const db = fresh();
    const repo = new Repository(db, entities.medicines);
    for (const [name, price] of [['أ دواء', 30], ['ب دواء', 10], ['ج شراب', 20]] as const) repo.create({ name, price });
    const r = repo.list({ search: 'دواء', sort: 'price', dir: 'asc', page: 1, pageSize: 2 });
    expect(r.total).toBe(2);
    expect(r.rows[0].price).toBeLessThanOrEqual(r.rows[1].price as number);
    expect(repo.list({ sort: 'id; DROP TABLE medicines' }).total).toBe(3);
    const c = repo.create({ name: 'N', evil: 1 });
    expect(c.name).toBe('N');
    expect(() => repo.create({ name: '' })).toThrow();
    expect(repo.update(c.id as number, { stock: 5 })?.stock).toBe(5);
    expect(repo.remove(c.id as number)).toBe(true);
  });
  it('escapes LIKE wildcards', () => {
    const repo = new Repository(fresh(), entities.medicines);
    repo.create({ name: 'abc' });
    expect(repo.list({ search: '%' }).total).toBe(0);
  });
  it('supports inclusive range filters', () => {
    const repo = new Repository(fresh(), entities.medicines);
    repo.create({ name: 'a', price: 5 }); repo.create({ name: 'b', price: 15 }); repo.create({ name: 'c', price: 25 });
    expect(repo.list({ filters: { price__gte: 10, price__lte: 15 } }).total).toBe(1);
    expect(repo.list({ filters: { 'price__gte; DROP': 10 } }).total).toBe(3);
  });
});

describe('auth', () => {
  it('seeds admin and verifies passwords', () => {
    const db = fresh();
    seedAdmin(db);
    expect(login(db, 'admin', 'admin123').mustChangePassword).toBe(true);
    expect(() => login(db, 'admin', 'nope')).toThrow();
    expect(hashPassword('a', 's').hash).toBe(hashPassword('a', 's').hash);
  });
});
