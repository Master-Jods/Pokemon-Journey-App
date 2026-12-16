import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export async function openLocalStore(path) {
  const { DatabaseSync } = await import('node:sqlite')
  mkdirSync(dirname(path), { recursive: true })
  const database = new DatabaseSync(path)
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS event_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      revision INTEGER NOT NULL,
      payload TEXT
    );
    INSERT OR IGNORE INTO event_state (id, revision, payload) VALUES (1, 0, NULL);
  `)
  const read = database.prepare('SELECT revision, payload FROM event_state WHERE id = 1')
  const write = database.prepare('UPDATE event_state SET revision = revision + 1, payload = ? WHERE id = 1 AND revision = ?')
  return {
    load() {
      const { revision, payload } = read.get()
      return { revision, payload: payload === null ? null : JSON.parse(payload) }
    },
    save(revision, payload) {
      const result = write.run(JSON.stringify(payload), revision)
      if (result.changes !== 1) throw new Error('Event state changed. Fetch current state and retry.')
      return revision + 1
    },
    close() { database.close() },
  }
}
