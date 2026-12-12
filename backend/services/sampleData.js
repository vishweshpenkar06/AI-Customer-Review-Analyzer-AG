// Sample review seeds for the demo. Reviews and analyses are deterministic, so a
// new business can see a populated dashboard with no AI key (Phase 1 gate).
import db, { pool } from '../db.js';

const THEME_LABELS = {
  noise: 'Noise', cleanliness: 'Cleanliness', staff: 'Staff', check_in: 'Check-in',
  hot_water: 'Hot water', wifi: 'Wifi', breakfast: 'Breakfast', value: 'Value',
  room_condition: 'Room condition', bathroom: 'Bathroom', ac: 'Air conditioning',
  parking: 'Parking', safety: 'Safety', bed: 'Bed comfort', location: 'Location',
  booking_mismatch: 'Booking mismatch', amenities: 'Amenities',
  product_quality: 'Product quality', availability: 'Availability', pricing: 'Pricing',
  billing_wait: 'Billing wait', returns: 'Returns', delivery: 'Delivery',
  sizing: 'Sizing', packaging: 'Packaging', online_mismatch: 'Online mismatch',
};

const EMOTIONS = {
  1: ['frustrated', 'angry'],
  2: ['disappointed', 'annoyed'],
  3: ['neutral'],
  4: ['satisfied'],
  5: ['happy', 'grateful'],
};

// [stars, aspect tag, review text]
const HOTEL_REVIEWS = [
  [1, 'noise', 'The road-facing room was so loud we barely slept. Traffic continued past midnight and the walls are paper thin.'],
  [2, 'noise', 'Room was clean but the street noise at night made it hard to sleep. Ask for a room at the back.'],
  [1, 'noise', 'Guests in the corridor were shouting until 2am. No one from the front desk intervened.'],
  [5, 'location', 'Perfect location near the market, and the room was quiet despite being central.'],
  [2, 'cleanliness', 'Bathroom had hair on the floor and the towels smelled damp. Housekeeping needs to check properly.'],
  [1, 'cleanliness', 'The bedsheets had stains and the room smelled musty. We asked for a change and waited an hour.'],
  [3, 'cleanliness', 'Room was tidy but the bathroom grout was black and the bin had not been emptied.'],
  [5, 'staff', 'The front desk team was warm and helped us with an early check-in. Great hospitality.'],
  [2, 'staff', 'Staff were polite but clearly understaffed. Calls to reception went unanswered for 20 minutes.'],
  [1, 'check_in', 'Check-in took 50 minutes because our booking was not found. We were tired after a long train ride.'],
  [2, 'check_in', 'We arrived at 3pm and the room still was not ready. The wait ruined the first afternoon.'],
  [1, 'hot_water', 'No hot water in the evening. The shower was cold and reception said the boiler was being fixed.'],
  [2, 'hot_water', 'Hot water ran out after two showers. Not acceptable for the price we paid.'],
  [1, 'wifi', 'Wifi kept dropping and was unusable for a work call. The signal was weak in the room.'],
  [2, 'wifi', 'Wifi worked in the lobby only. Could not stream or take calls from the room.'],
  [2, 'breakfast', 'Breakfast was cold and limited. Only toast and tea were left by 9am.'],
  [1, 'breakfast', 'Breakfast was stale bread and watery coffee. For this price I expected much more.'],
  [5, 'breakfast', 'Lovely breakfast with fresh fruit and local dishes. The staff remembered our tea preferences.'],
  [2, 'value', 'Paid premium rates for a room that smelled damp and had a broken chair. Poor value.'],
  [3, 'value', 'Fair price for a basic room, but extras were overpriced.'],
  [1, 'room_condition', 'The AC rattled all night and the window handle was broken. Maintenance never came.'],
  [2, 'room_condition', 'The mattress sagged and the lamp did not work. The room needs a refresh.'],
  [1, 'bathroom', 'The bathroom door did not close and the shower flooded the floor.'],
  [2, 'bathroom', 'Small bathroom with a cracked sink and no ventilation.'],
  [1, 'ac', 'The AC did not cool the room at all. We opened the window and got bitten by mosquitoes.'],
  [2, 'parking', 'No parking on site and the nearby lot was full. Had to circle for 30 minutes.'],
  [5, 'parking', 'Free parking right outside and easy access to the highway.'],
  [1, 'safety', 'The main door lock was loose and the corridor light was out. We did not feel safe.'],
  [3, 'safety', 'The area felt safe, but the fire exit was blocked with boxes.'],
  [2, 'bed', 'The bed was hard and the pillows flat. Woke up with a stiff neck.'],
  [5, 'bed', 'The bed was very comfortable and the room was spotless. Slept well.'],
  [1, 'booking_mismatch', 'We booked a deluxe room with a balcony and got a small room facing a wall.'],
  [2, 'booking_mismatch', 'Photos did not match the room. The pool shown in the listing was closed.'],
  [3, 'amenities', 'Pool was closed for renovation with no notice. Gym was tiny but usable.'],
  [5, 'amenities', 'The rooftop pool and gym were in great shape. Kids loved it.'],
  [2, 'noise', 'Wedding music from the banquet hall played until midnight. Reception offered earplugs.'],
  [1, 'noise', 'Loud banging from the kitchen at 6am. No chance of a lie-in.'],
  [3, 'noise', 'Some corridor noise at night, otherwise a comfortable stay.'],
  [2, 'cleanliness', 'The carpet had visible stains and the room smelled of smoke despite being non-smoking.'],
  [1, 'cleanliness', 'Cockroach in the bathroom. We checked out a day early.'],
  [4, 'staff', 'Friendly staff and quick room service. Only the lift was slow.'],
  [4, 'location', 'Walkable to the beach and restaurants. Room was small but clean.'],
  [1, 'check_in', 'Reception was empty for 25 minutes when we arrived. Another guest had to call the manager.'],
  [2, 'wifi', 'Wifi password changes daily and nobody told us. Annoying for a business trip.'],
  [1, 'hot_water', 'The tap water was brown in the morning. Staff said it was normal after rain.'],
  [3, 'value', 'Clean and central, but breakfast is not included and the cafe is pricey.'],
  [2, 'breakfast', 'Breakfast area was crowded and staff could not keep up with refills.'],
  [5, 'staff', 'The manager arranged a birthday cake for our daughter. Incredibly thoughtful.'],
  [1, 'room_condition', 'Mould on the ceiling and the window would not shut. The room was damp all night.'],
  [2, 'parking', 'Parking gate was locked at night and the guard was not around to open it.'],
  [1, 'safety', 'Our room door had a broken chain lock. We asked twice and nobody fixed it.'],
  [4, 'cleanliness', 'Spotless room and fresh towels every day. The bathroom was small but clean.'],
  [3, 'bed', 'Bed was okay, pillows too soft. Room was quiet.'],
  [2, 'booking_mismatch', 'We asked for a twin room and got a double. No alternative offered.'],
  [5, 'breakfast', 'Huge breakfast spread with fresh local food. Staff kept everything warm.'],
  [2, 'noise', 'Thin walls. We could hear the TV and conversations from the next room.'],
  [1, 'staff', 'The receptionist was dismissive when we reported the broken shower.'],
  [4, 'value', 'Good value for a family room. Parking was easy.'],
  [3, 'wifi', 'Wifi was fine in the lobby but slow in the room.'],
  [1, 'amenities', 'Pool was dirty and the gym equipment broken. The photos oversold the hotel.'],
];

const SHOP_REVIEWS = [
  [1, 'product_quality', 'The fabric of the shirt started pilling after one wash. Very disappointed.'],
  [2, 'product_quality', 'The stitching came loose on the sleeve after two wears.'],
  [5, 'product_quality', 'Great quality cotton and the colours have not faded after several washes.'],
  [1, 'availability', 'They never have my size in stock. Third visit, same answer.'],
  [2, 'availability', 'Wanted a specific colour but only display pieces were left.'],
  [1, 'pricing', 'Charged more than the marked price at the counter. Had to argue about it.'],
  [2, 'pricing', 'Prices are higher than the shop next door for the same brand.'],
  [4, 'pricing', 'Fair prices during the sale and the staff helped me compare options.'],
  [5, 'staff', 'The staff were patient with my kids and helped us find a gift quickly.'],
  [1, 'staff', 'The cashier was rude when I asked for a bag.'],
  [2, 'staff', 'Staff followed me around the store as if I was going to steal something.'],
  [1, 'billing_wait', 'The billing queue took 25 minutes with only one counter open.'],
  [2, 'billing_wait', 'Long wait at checkout during lunch hour. Need more staff.'],
  [5, 'billing_wait', 'Quick billing and the staff accepted UPI without fuss.'],
  [2, 'cleanliness', 'The trial room was dirty and the mirror was smudged.'],
  [1, 'cleanliness', 'Floor was dusty and the shelves had cobwebs. Not pleasant to shop.'],
  [2, 'returns', 'They refused a return on an unused item with the tag on. Policy is unclear.'],
  [1, 'returns', 'Return process took three visits and several phone calls.'],
  [4, 'returns', 'Easy exchange when the size did not fit. No arguments.'],
  [4, 'delivery', 'Order arrived in two days and was packed safely.'],
  [1, 'delivery', 'Delivery arrived a week late and the box was crushed.'],
  [2, 'delivery', 'Paid for express delivery but it came after four days.'],
  [1, 'sizing', 'Sizes run very small. The XL fits like an M and there is no size chart online.'],
  [2, 'sizing', 'Tried three sizes and none matched the measurements on the website.'],
  [5, 'sizing', 'The size guide was accurate and the fit was perfect.'],
  [1, 'packaging', 'The glass item was wrapped in one thin sheet and arrived broken.'],
  [2, 'packaging', 'Packaging was damaged and the dress inside had a mark.'],
  [3, 'parking', 'Parking is limited, but the shop validates two hours.'],
  [1, 'parking', 'No parking nearby. Had to pay for a lot two streets away.'],
  [1, 'online_mismatch', 'The colour online was deep blue, the dress that arrived is grey.'],
  [2, 'online_mismatch', 'The product has fewer features than the website description says.'],
  [5, 'product_quality', 'Excellent quality leather and the stitching is neat. Worth the price.'],
  [1, 'product_quality', 'The shoe sole separated within a month. They refused to replace it.'],
  [2, 'availability', 'Asked for a common size and was told to come back next week.'],
  [3, 'pricing', 'Prices are okay but the return fee is hidden.'],
  [1, 'staff', 'No one offered help and the staff were chatting at the counter.'],
  [2, 'billing_wait', 'Only one billing counter and the card machine was not working.'],
  [4, 'cleanliness', 'Clean store, well organised shelves, easy to browse.'],
  [1, 'returns', 'Refund was promised in 5 days and never arrived. Had to chase twice.'],
  [2, 'delivery', 'Delivery person left the parcel at the wrong building.'],
  [1, 'sizing', 'The dress shrank two sizes after the first wash. Care label was missing.'],
  [2, 'packaging', 'Too much plastic packaging for a small item.'],
  [5, 'staff', 'The owner remembered my last purchase and suggested matching accessories.'],
  [1, 'online_mismatch', 'Ordered a cotton shirt and received a polyester blend.'],
  [4, 'value', 'Good discounts and decent quality for the price.'],
];

const AUTHORS = ['Rohit S.', 'Priya M.', 'Amit K.', 'Neha D.', 'Vikram R.', 'Sana P.', 'Arjun T.', 'Meera J.'];

// Seed tags are short for readability; causes use the canonical taxonomy names.
const COMMON_TAG_ASPECT = {
  staff: 'staff_behavior',
  check_in: 'check_in_out',
  hot_water: 'water_hot_water',
  breakfast: 'breakfast_food',
  value: 'value_for_money',
  ac: 'ac_heating',
  amenities: 'amenities_pool_gym',
  bed: 'bed_comfort',
  billing_wait: 'billing_wait_time',
  pricing: 'pricing_value',
  availability: 'product_availability',
  returns: 'returns_refunds',
  sizing: 'sizing_fit',
  packaging: 'packaging',
  delivery: 'delivery',
  online_mismatch: 'online_vs_instore_mismatch',
};
const HOTEL_TAG_ASPECT = { ...COMMON_TAG_ASPECT, parking: 'parking', cleanliness: 'cleanliness' };
const SHOP_TAG_ASPECT = {
  ...COMMON_TAG_ASPECT,
  parking: 'parking_access',
  cleanliness: 'store_cleanliness_ambience',
  value: 'pricing_value',
};

function sentimentFor(stars) {
  if (stars >= 4) return 'positive';
  if (stars === 3) return 'neutral';
  return 'negative';
}

function scoreFor(stars) {
  return { 1: 8, 2: 28, 3: 50, 4: 76, 5: 94 }[stars] ?? 50;
}

function dateFor(index, total) {
  // Denser near today so a 30-day causes view has enough evidence, while the
  // oldest rows still reach ~88 days back for trend comparison.
  const spread = Math.pow(index / Math.max(total - 1, 1), 1.6);
  const daysAgo = Math.round(spread * 88);
  return new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);
}

export function buildSampleReviews(type = 'hotel') {
  const rows = type === 'shop' ? SHOP_REVIEWS : HOTEL_REVIEWS;
  return rows.map(([starRating, tag, rawText], index) => ({
    rawText,
    starRating,
    source: 'sample',
    authorName: AUTHORS[index % AUTHORS.length],
    reviewDate: dateFor(index, rows.length),
    externalId: `sample-${index}`,
    isSample: true,
    aspectTag: (type === 'shop' ? SHOP_TAG_ASPECT : HOTEL_TAG_ASPECT)[tag] || tag,
    ownerCanFix: !['location', 'booking_mismatch', 'online_mismatch'].includes(tag),
    urgent: tag === 'safety' || /cockroach|mould|mold|hygiene|theft|unsafe/i.test(rawText),
    theme: THEME_LABELS[tag] || 'Other',
    sentimentScore: scoreFor(starRating),
    sentimentLabel: sentimentFor(starRating),
    emotions: EMOTIONS[starRating],
  }));
}

export function sampleTypeForIndustry(industry = '') {
  return /hotel|hospitality|resort|lodge|guest|homestay/i.test(industry) ? 'hotel' : 'shop';
}

// Idempotent: loading twice keeps the first set. Analyses are seeded too, so the
// dashboard is useful without an AI provider configured.
export async function loadSampleReviews(businessId, type = 'hotel') {
  const { rows: existing } = await pool.query(
    'SELECT COUNT(*) AS c FROM reviews WHERE business_id = $1 AND is_sample = 1',
    [businessId]
  );
  if (existing[0].c > 0) return { added: 0, total: Number(existing[0].c), existing: true };

  const reviews = buildSampleReviews(type);
  const insertReview = db.prepare(`
    INSERT OR IGNORE INTO reviews
      (business_id, raw_text, source, author_name, star_rating, review_date, external_id, is_sample)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    RETURNING id
  `);
  const insertAnalysis = db.prepare(`
    INSERT INTO ai_analyses (review_id, business_id, sentiment_score, sentiment_label, themes, emotions)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (review_id) DO UPDATE SET
      sentiment_score = excluded.sentiment_score,
      sentiment_label = excluded.sentiment_label,
      themes = excluded.themes,
      emotions = excluded.emotions
  `);
  const insertV2Analysis = db.prepare(`
    INSERT INTO review_analyses
      (review_id, business_id, overall, score, language, urgent, urgent_reason, needs_reply, prompt_version, model)
    VALUES (?, ?, ?, ?, 'en', ?, ?, ?, 1, 'sample')
    ON CONFLICT (review_id) DO UPDATE SET
      overall = excluded.overall, score = excluded.score, urgent = excluded.urgent,
      urgent_reason = excluded.urgent_reason, needs_reply = excluded.needs_reply, model = excluded.model
  `);
  const insertAspect = db.prepare(`
    INSERT INTO review_aspects (review_id, business_id, aspect, mood, severity, evidence, owner_can_fix)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  let added = 0;
  const insertAll = db.transaction(() => {
    for (const review of reviews) {
      const row = insertReview.get(
        businessId, review.rawText, review.source, review.authorName,
        review.starRating, review.reviewDate, review.externalId
      );
      if (!row) continue;
      added += 1;
      insertAnalysis.run(
        row.id, businessId, review.sentimentScore, review.sentimentLabel,
        JSON.stringify([review.theme]), JSON.stringify(review.emotions)
      );

      const overall = review.starRating >= 4 ? 'happy' : review.starRating === 3 ? 'mixed' : 'unhappy';
      insertV2Analysis.run(
        row.id, businessId, overall, review.sentimentScore,
        review.urgent ? 1 : 0, review.urgent ? 'Safety or hygiene concern' : null,
        review.starRating <= 3 ? 1 : 0
      );
      const mood = review.starRating >= 4 ? 'positive' : review.starRating === 3 ? 'neutral' : 'negative';
      const severity = review.starRating <= 1 ? 3 : review.starRating === 2 ? 2 : 1;
      insertAspect.run(
        row.id, businessId, review.aspectTag, mood, severity,
        review.rawText.slice(0, 140), review.ownerCanFix ? 1 : 0
      );
    }
  });
  insertAll();

  return { added, total: added, existing: false };
}

export async function removeSampleReviews(businessId) {
  // ai_analyses and responses cascade from reviews.
  const result = await pool.query(
    'DELETE FROM reviews WHERE business_id = $1 AND is_sample = 1',
    [businessId]
  );
  return result.rowCount;
}
