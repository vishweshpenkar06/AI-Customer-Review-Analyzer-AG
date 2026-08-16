import { pool } from '../db.js';

// Fetch reviews from Yelp Fusion API
async function fetchYelpReviews(apiKey, businessId) {
  const res = await fetch(
    `https://api.yelp.com/v3/businesses/${businessId}/reviews?sort_by=newest&limit=50`,
    { headers: { Authorization: `Bearer ${apiKey}` } }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.description || `Yelp API error: ${res.status}`);
  }
  const data = await res.json();
  return (data.reviews || []).map(r => ({
    rawText: r.text,
    starRating: r.rating,
    authorName: r.user?.name || 'Anonymous',
    reviewDate: r.time_created?.split(' ')[0] || new Date().toISOString().split('T')[0],
    source: 'yelp',
    externalId: r.id || `${r.user?.name}-${r.time_created}`,
  }));
}

// Fetch reviews from Google Places API
async function fetchGoogleReviews(apiKey, placeId) {
  const res = await fetch(
    `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=reviews&key=${apiKey}`
  );
  if (!res.ok) {
    throw new Error(`Google API error: ${res.status}`);
  }
  const data = await res.json();
  if (data.status !== 'OK') {
    throw new Error(`Google API: ${data.status} — ${data.error_message || ''}`);
  }
  return (data.result?.reviews || []).map(r => ({
    rawText: r.text,
    starRating: r.rating,
    authorName: r.author_name || 'Anonymous',
    reviewDate: new Date(r.time * 1000).toISOString().split('T')[0],
    source: 'google',
    externalId: r.author_name || `google-${r.time}`,
  }));
}

// Upsert reviews — skip if external_id already exists for this business
function upsertReviews(db, businessId, reviews) {
  const insert = db.prepare(`
    INSERT INTO reviews (business_id, raw_text, source, author_name, star_rating, review_date)
    SELECT $1, $2, $3, $4, $5, $6
    WHERE NOT EXISTS (
      SELECT 1 FROM reviews
      WHERE business_id = $1 AND author_name = $4 AND review_date = $5 AND source = $3
    )
  `);
  let added = 0;
  const run = db.transaction((revs) => {
    for (const r of revs) {
      const result = insert.run(
        businessId, r.rawText, r.source, r.authorName, r.starRating, r.reviewDate
      );
      added += result.changes;
    }
  });
  run(reviews);
  return added;
}

// Sync one business — returns { added, total, errors }
export async function syncBusiness(businessId) {
  const { rows: configs } = await pool.query(
    'SELECT * FROM sync_config WHERE business_id = $1 AND enabled = 1',
    [businessId]
  );
  if (!configs.length) return { added: 0, total: 0, errors: [] };

  const config = configs[0];
  const errors = [];
  let reviews = [];

  try {
    if (config.platform === 'yelp') {
      reviews = await fetchYelpReviews(config.api_key, config.external_id);
    } else if (config.platform === 'google') {
      reviews = await fetchGoogleReviews(config.api_key, config.external_id);
    }
  } catch (err) {
    errors.push(`${config.platform}: ${err.message}`);
  }

  // ponytail: import db directly for transaction support — pool.query wrapper
  // doesn't expose the raw better-sqlite3 instance needed for .transaction().
  const dbMod = await import('../db.js');
  const added = upsertReviews(dbMod.default, businessId, reviews);

  await pool.query(
    'UPDATE sync_config SET last_sync_at = datetime("now"), updated_at = datetime("now") WHERE id = $1',
    [config.id]
  );

  return { added, total: reviews.length, errors };
}

// Sync all enabled businesses
export async function syncAll() {
  const { rows: configs } = await pool.query(
    'SELECT business_id FROM sync_config WHERE enabled = 1'
  );
  const results = [];
  for (const { business_id } of configs) {
    const result = await syncBusiness(business_id);
    results.push({ businessId: business_id, ...result });
  }
  return results;
}
