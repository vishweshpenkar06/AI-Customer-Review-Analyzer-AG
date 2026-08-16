import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';

// ponytail: test upsertReviews with a real in-memory SQLite — exact SQL logic
// from backend/services/reviewSync.js:48-64.

let upsertReviews;

before(() => {
  upsertReviews = (db, businessId, reviews) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS reviews (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL,
        raw_text TEXT NOT NULL,
        source TEXT DEFAULT 'manual',
        author_name TEXT,
        star_rating INTEGER,
        review_date TEXT,
        external_id TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        UNIQUE(business_id, source, external_id)
      )
    `);
    const insert = db.prepare(`
      INSERT OR IGNORE INTO reviews (business_id, raw_text, source, author_name, star_rating, review_date, external_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    let added = 0;
    const run = db.transaction((revs) => {
      for (const r of revs) {
        const result = insert.run(
          businessId, r.rawText, r.source, r.authorName, r.starRating, r.reviewDate, r.externalId
        );
        added += result.changes;
      }
    });
    run(reviews);
    return added;
  };
});

describe('upsertReviews dedup (backend)', () => {
  it('inserts a new review', () => {
    const db = new Database(':memory:');
    const reviews = [{ rawText: 'Great!', source: 'google', authorName: 'Alice', starRating: 5, reviewDate: '2026-01-01', externalId: 'g1' }];
    const added = upsertReviews(db, 'biz1', reviews);
    assert.equal(added, 1);
    const rows = db.prepare('SELECT * FROM reviews WHERE business_id = ?').all('biz1');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].raw_text, 'Great!');
    db.close();
  });

  it('skips duplicate external_id (dedup)', () => {
    const db = new Database(':memory:');
    const r1 = [{ rawText: 'Good', source: 'google', authorName: 'Bob', starRating: 4, reviewDate: '2026-01-01', externalId: 'g1' }];
    const r2 = [{ rawText: 'Good again', source: 'google', authorName: 'Bob', starRating: 4, reviewDate: '2026-01-01', externalId: 'g1' }];
    upsertReviews(db, 'biz1', r1);
    const added = upsertReviews(db, 'biz1', r2);
    assert.equal(added, 0);
    const rows = db.prepare('SELECT * FROM reviews WHERE business_id = ?').all('biz1');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].raw_text, 'Good');
    db.close();
  });

  it('inserts reviews with NULL external_id (manual reviews always insert)', () => {
    const db = new Database(':memory:');
    const r1 = [{ rawText: 'Manual 1', source: 'manual', authorName: null, starRating: 3, reviewDate: '2026-01-01', externalId: null }];
    const r2 = [{ rawText: 'Manual 2', source: 'manual', authorName: null, starRating: 2, reviewDate: '2026-01-02', externalId: null }];
    upsertReviews(db, 'biz1', r1);
    const added = upsertReviews(db, 'biz1', r2);
    assert.equal(added, 1);
    const rows = db.prepare('SELECT * FROM reviews WHERE business_id = ?').all('biz1');
    assert.equal(rows.length, 2);
    db.close();
  });

  it('inserts reviews from different sources with same external_id', () => {
    const db = new Database(':memory:');
    const google = [{ rawText: 'Google review', source: 'google', authorName: 'X', starRating: 5, reviewDate: '2026-01-01', externalId: 'ext1' }];
    const yelp = [{ rawText: 'Yelp review', source: 'yelp', authorName: 'X', starRating: 5, reviewDate: '2026-01-01', externalId: 'ext1' }];
    upsertReviews(db, 'biz1', google);
    const added = upsertReviews(db, 'biz1', yelp);
    assert.equal(added, 1);
    const rows = db.prepare('SELECT * FROM reviews WHERE business_id = ?').all('biz1');
    assert.equal(rows.length, 2);
    db.close();
  });

  it('counts added correctly in batch', () => {
    const db = new Database(':memory:');
    const reviews = [
      { rawText: 'R1', source: 'google', authorName: 'A', starRating: 5, reviewDate: '2026-01-01', externalId: 'g1' },
      { rawText: 'R2', source: 'google', authorName: 'B', starRating: 4, reviewDate: '2026-01-02', externalId: 'g2' },
      { rawText: 'R3', source: 'google', authorName: 'C', starRating: 3, reviewDate: '2026-01-03', externalId: 'g3' },
    ];
    const added = upsertReviews(db, 'biz1', reviews);
    assert.equal(added, 3);
    db.close();
  });
});
