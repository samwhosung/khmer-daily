// @vitest-environment node
import { expect, it } from 'vitest'
import { openDb, tx } from '../../src/server/db'

it('tx reports what went wrong, also when SQLite has already rolled back by itself (a full disk)', () => {
  const db = openDb(':memory:')
  db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY)')
  const add = (sql: string) => () => {
    db.exec('INSERT INTO t VALUES (1)')
    db.exec(sql)
  }
  // OR ROLLBACK ends the transaction the way "database or disk is full" does.
  expect(() => tx(db, add('INSERT OR ROLLBACK INTO t VALUES (1)'))).toThrow(/UNIQUE constraint failed/)
  expect(() => tx(db, add('INSERT INTO t VALUES (1)'))).toThrow(/UNIQUE constraint failed/)
  expect(db.prepare('SELECT COUNT(*) AS n FROM t').get()).toEqual({ n: 0 })
  tx(db, () => db.exec('INSERT INTO t VALUES (2)')) // and the next one works
  expect(db.prepare('SELECT COUNT(*) AS n FROM t').get()).toEqual({ n: 1 })
})
