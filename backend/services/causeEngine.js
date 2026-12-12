import { z } from 'zod';
import { callGemini, cleanJSON } from './geminiClient.js';

export const PROMPT_VERSION = 1;

export const TAXONOMIES = {
  hotel: ['cleanliness', 'room_condition', 'bathroom', 'bed_comfort', 'noise', 'ac_heating', 'wifi',
    'staff_behavior', 'check_in_out', 'breakfast_food', 'location', 'value_for_money', 'safety',
    'parking', 'water_hot_water', 'amenities_pool_gym', 'booking_mismatch', 'other'],
  shop: ['product_quality', 'product_availability', 'pricing_value', 'staff_behavior', 'billing_wait_time',
    'store_cleanliness_ambience', 'returns_refunds', 'delivery', 'sizing_fit', 'packaging',
    'parking_access', 'online_vs_instore_mismatch', 'other'],
  cafe_restaurant: ['food_taste', 'portion_value', 'service_speed', 'staff_behavior', 'cleanliness',
    'ambience_noise', 'pricing', 'order_accuracy', 'wait_time', 'hygiene', 'delivery_packaging', 'other'],
};

export const ASPECT_TITLES = {
  cleanliness: 'Rooms are not clean enough',
  room_condition: 'Rooms need repairs',
  bathroom: 'Bathroom problems',
  bed_comfort: 'Beds are uncomfortable',
  noise: 'Guests are kept awake by noise',
  ac_heating: 'Air conditioning or heating fails',
  wifi: 'Wifi is unreliable',
  staff_behavior: 'Staff attitude disappoints guests',
  check_in_out: 'Check-in is slow or confusing',
  breakfast_food: 'Breakfast disappoints',
  location: 'Location expectations',
  value_for_money: 'Guests feel it is overpriced',
  safety: 'Guests feel unsafe',
  parking: 'Parking is a problem',
  water_hot_water: 'Hot water is unreliable',
  amenities_pool_gym: 'Amenities are closed or broken',
  booking_mismatch: 'Room does not match the booking',
  product_quality: 'Product quality is inconsistent',
  product_availability: 'Products or sizes are out of stock',
  pricing_value: 'Prices feel unfair',
  billing_wait_time: 'Billing queues are too long',
  store_cleanliness_ambience: 'Store is not clean or pleasant',
  returns_refunds: 'Returns and refunds are difficult',
  delivery: 'Delivery is late or damaged',
  sizing_fit: 'Sizing is wrong',
  packaging: 'Packaging is poor',
  parking_access: 'Parking or access is difficult',
  online_vs_instore_mismatch: 'Product does not match the listing',
  food_taste: 'Food taste disappoints',
  portion_value: 'Portions do not feel worth the price',
  service_speed: 'Service is too slow',
  ambience_noise: 'The place is too noisy',
  order_accuracy: 'Orders are often wrong',
  wait_time: 'Waiting times are too long',
  hygiene: 'Hygiene is a concern',
  delivery_packaging: 'Delivery packaging is poor',
  other: 'Other recurring complaints',
};

const KEYWORDS = {
  cleanliness: ['dirty', 'clean', 'stain', 'smell', 'musty', 'hair', 'cockroach', 'mould', 'mold', ' dusty', 'cobweb'],
  room_condition: ['broken', 'damp', 'cracked', 'lamp', 'window', 'mattress', 'rust', 'leak', 'mould', 'mold'],
  bathroom: ['bathroom', 'shower', 'toilet', 'sink', 'tap', 'grout'],
  bed_comfort: ['bed', 'mattress', 'pillow', 'slept'],
  noise: ['noise', 'noisy', 'loud', 'music', 'traffic', 'walls', 'corridor', 'shouting', 'banging'],
  ac_heating: ['ac ', 'air conditioning', 'heater', 'heating', 'aircon'],
  wifi: ['wifi', 'internet', 'signal'],
  staff_behavior: ['staff', 'receptionist', 'manager', 'rude', 'helpful', 'service'],
  check_in_out: ['check-in', 'check in', 'checkin', 'reception', 'booking'],
  breakfast_food: ['breakfast', 'coffee', 'tea', 'bread', 'toast'],
  location: ['location', 'beach', 'market', 'central', 'walkable'],
  value_for_money: ['price', 'value', 'overpriced', 'expensive', 'paid'],
  safety: ['safe', 'lock', 'fire exit', 'security', 'unsafe'],
  parking: ['parking', 'car', 'lot'],
  water_hot_water: ['hot water', 'cold shower', 'tap water', 'boiler'],
  amenities_pool_gym: ['pool', 'gym', 'spa'],
  booking_mismatch: ['booked', 'room type', 'photos', 'listing', 'twin', 'double', 'balcony'],
  product_quality: ['quality', 'fabric', 'stitching', 'faded', 'sole', 'broke'],
  product_availability: ['stock', 'size', 'colour', 'color', 'availability'],
  pricing_value: ['price', 'expensive', 'overpriced', 'discount', 'fee'],
  billing_wait_time: ['queue', 'billing', 'counter', 'checkout', 'wait'],
  store_cleanliness_ambience: ['dirty', 'dusty', 'clean', 'trial room', 'cobweb'],
  returns_refunds: ['return', 'refund', 'exchange'],
  delivery: ['delivery', 'delivered', 'courier', 'parcel'],
  sizing_fit: ['size', 'fit', 'small', 'large', 'shrank'],
  packaging: ['packaging', 'wrapped', 'box', 'broken'],
  parking_access: ['parking', 'lot', 'access'],
  online_vs_instore_mismatch: ['online', 'website', 'colour', 'color', 'description', 'photos'],
  food_taste: ['taste', 'bland', 'cold food', 'stale', 'delicious'],
  portion_value: ['portion', 'quantity', 'value'],
  service_speed: ['slow', 'quick', 'service'],
  ambience_noise: ['noise', 'noisy', 'loud', 'music'],
  order_accuracy: ['wrong order', 'missing', 'order'],
  wait_time: ['wait', 'queue', 'minutes'],
  hygiene: ['hygiene', 'dirty', 'cockroach', 'stale'],
  delivery_packaging: ['delivery', 'packaging', 'spill'],
  other: [],
};

const URGENT_PATTERN = /safety|unsafe|fire|lock|theft|stole|harass|discriminat|legal|health|hygiene|cockroach|mould|mold|bed ?bug/i;
const NEGATIVE_CUE = /dirty|noisy|rude|broken|slow|cold|leak|stain|smell|hard|late|wait|refus|bad|poor|terrible|awful|worst|not working|closed|dismiss/i;

const aspectSchema = z.object({
  aspect: z.string(),
  mood: z.enum(['positive', 'negative', 'neutral']),
  severity: z.number().int().min(1).max(3),
  evidence: z.string().min(1).max(140),
  owner_can_fix: z.boolean().default(true),
});

const reviewAnalysisSchema = z.object({
  review_id: z.string(),
  overall: z.enum(['happy', 'mixed', 'unhappy']),
  score: z.number().min(0).max(100),
  language: z.string().default('en'),
  aspects: z.array(aspectSchema).max(6).default([]),
  urgent: z.boolean().default(false),
  urgent_reason: z.string().nullable().optional(),
  needs_reply: z.boolean().default(true),
});

const aiResponseSchema = z.object({ analyses: z.array(reviewAnalysisSchema) });

const fixesSchema = z.object({
  fixes: z.array(z.object({
    title: z.string().min(1).max(120),
    detail: z.string().min(1).max(400),
    effort: z.enum(['low', 'medium', 'high']).default('medium'),
    cost: z.enum(['free', 'low', 'medium']).default('low'),
    impact: z.enum(['low', 'medium', 'high']).default('medium'),
  })).min(1).max(3),
});

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('AI timeout')), ms)),
  ]);
}

function taxonomyFor(businessType = 'hotel') {
  return TAXONOMIES[businessType] || TAXONOMIES.hotel;
}

function normalizeAspect(aspect, taxonomy) {
  const cleaned = String(aspect || '').trim().toLowerCase().replace(/\s+/g, '_');
  return taxonomy.includes(cleaned) ? cleaned : 'other';
}

function overallFor(rating, negativeCount, positiveCount) {
  if (rating) return rating >= 4 ? 'happy' : rating === 3 ? 'mixed' : 'unhappy';
  if (negativeCount > positiveCount) return 'unhappy';
  if (negativeCount === 0 && positiveCount > 0) return 'happy';
  return 'mixed';
}

export function heuristicAnalyze(review, businessType = 'hotel') {
  const text = String(review.raw_text || review.rawText || '');
  const lower = text.toLowerCase();
  const rating = Number(review.star_rating ?? review.starRating) || null;
  const taxonomy = taxonomyFor(businessType);
  const urgent = URGENT_PATTERN.test(text);
  const negativeCue = NEGATIVE_CUE.test(text);

  const moodForAspect = () => {
    if (rating && rating <= 2) return 'negative';
    if (rating && rating >= 4) return negativeCue ? 'neutral' : 'positive';
    if (rating === 3) return negativeCue ? 'negative' : 'neutral';
    return negativeCue ? 'negative' : 'positive';
  };

  const aspects = [];
  for (const aspect of taxonomy) {
    if (aspect === 'other') continue;
    for (const keyword of KEYWORDS[aspect] || []) {
      const idx = lower.indexOf(keyword);
      if (idx === -1) continue;
      const start = Math.max(0, idx - 50);
      const evidence = text.slice(start, start + 140);
      if (!evidence.trim()) continue;
      const mood = moodForAspect();
      aspects.push({
        aspect,
        mood,
        severity: mood === 'negative' ? (urgent ? 3 : rating && rating <= 2 ? 2 : 1) : 1,
        evidence,
        owner_can_fix: !['location', 'booking_mismatch', 'online_vs_instore_mismatch'].includes(aspect),
      });
      break;
    }
    if (aspects.length >= 4) break;
  }

  const negativeCount = aspects.filter(a => a.mood === 'negative').length;
  const positiveCount = aspects.filter(a => a.mood === 'positive').length;
  const overall = overallFor(rating, negativeCount, positiveCount);
  const score = rating ? Math.min(100, Math.max(0, rating * 20)) : overall === 'happy' ? 80 : overall === 'mixed' ? 50 : 25;

  return {
    review_id: review.id,
    overall,
    score,
    language: /[\u0900-\u097F]/.test(text) ? 'hi' : 'en',
    aspects,
    urgent,
    urgent_reason: urgent ? 'Safety or hygiene concern mentioned' : null,
    needs_reply: overall !== 'happy' || negativeCount > 0,
    model: 'heuristic',
  };
}

export function parseAiAnalyses(rawText, reviews, businessType) {
  const parsed = aiResponseSchema.parse(cleanJSON(rawText));
  const byId = new Map(reviews.map(r => [r.id, r]));
  const taxonomy = taxonomyFor(businessType);
  const result = new Map();

  for (const analysis of parsed.analyses) {
    const review = byId.get(analysis.review_id);
    if (!review) continue;
    const raw = review.raw_text || review.rawText || '';

    const aspects = analysis.aspects
      .map(a => ({ ...a, aspect: normalizeAspect(a.aspect, taxonomy), evidence: a.evidence.trim() }))
      // Hallucinated quotes are worse than no quote: drop anything not in the source.
      .filter(a => a.evidence && raw.includes(a.evidence))
      .slice(0, 5);

    result.set(analysis.review_id, {
      ...analysis,
      aspects,
      model: 'ai',
      needs_reply: analysis.needs_reply ?? analysis.overall !== 'happy',
    });
  }
  return result;
}

function promptFor(reviews, businessType) {
  const taxonomy = taxonomyFor(businessType);
  return `You analyze customer reviews for a small ${businessType}. For each review return ONLY valid JSON.
Use only these aspects: ${taxonomy.join(', ')}. If none fit, use "other".
Evidence must be an exact quote from the review (max 140 characters).
Severity: 1 minor annoyance, 2 real problem, 3 serious (safety, hygiene, repeat-customer loss).
Mark urgent only for safety, hygiene/health, harassment/discrimination, theft, legal threats.
Do not invent facts. If a review is vague, return fewer aspects.
Reviews may be English, Hindi, Marathi, or mixed. Keep evidence in the original language.
Return {"analyses": [...]} with one object per review, no markdown.

Each object:
{"review_id":"...","overall":"happy|mixed|unhappy","score":0-100,"language":"en",
 "aspects":[{"aspect":"...","mood":"positive|negative|neutral","severity":1,"evidence":"...","owner_can_fix":true}],
 "urgent":false,"urgent_reason":null,"needs_reply":true}

Reviews:
${reviews.map(r => `[REVIEW ${r.id}]: ${r.raw_text || r.rawText}`).join('\n\n')}`;
}

export async function analyzeReviewBatch(reviews, businessType = 'hotel') {
  try {
    const raw = await withTimeout(
      callGemini(promptFor(reviews, businessType), 'You are an expert customer feedback analyst. Return JSON only.'),
      25000
    );
    const parsed = parseAiAnalyses(raw, reviews, businessType);
    return reviews.map(r => parsed.get(r.id) || heuristicAnalyze(r, businessType));
  } catch {
    return reviews.map(r => heuristicAnalyze(r, businessType));
  }
}

const SEVERITY_WEIGHT = { 1: 1, 2: 2.5, 3: 5 };

// Pure so it can be unit-tested without a database.
export function aggregateCauses(rows, windowDays = 30, now = Date.now()) {
  const day = 86400000;
  const current = new Map();
  const previous = new Map();
  const totalNegativeReviews = new Set();

  for (const row of rows) {
    if (row.mood !== 'negative') continue;
    const reviewedAt = Date.parse(`${String(row.review_date).slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(reviewedAt)) continue;
    const ageDays = Math.max(0, (now - reviewedAt) / day);
    const severity = SEVERITY_WEIGHT[row.severity] || 1;
    const weighted = severity * Math.exp(-ageDays / 30);

    if (ageDays <= windowDays) {
      totalNegativeReviews.add(row.review_id);
      const entry = current.get(row.aspect) || { aspect: row.aspect, mentions: 0, weighted: 0, quotes: [], first: null, last: null };
      entry.mentions += 1;
      entry.weighted += weighted;
      if (!entry.quotes.includes(row.evidence) && entry.quotes.length < 3) entry.quotes.push(row.evidence);
      const date = String(row.review_date).slice(0, 10);
      entry.first = entry.first ? (date < entry.first ? date : entry.first) : date;
      entry.last = entry.last ? (date > entry.last ? date : entry.last) : date;
      current.set(row.aspect, entry);
    } else if (ageDays <= windowDays * 2) {
      previous.set(row.aspect, (previous.get(row.aspect) || 0) + 1);
    }
  }

  const maxWeighted = Math.max(0, ...[...current.values()].map(e => e.weighted));
  const totalNeg = totalNegativeReviews.size;

  return [...current.values()]
    .map(entry => {
      const prev = previous.get(entry.aspect) || 0;
      const trendPct = prev === 0
        ? (entry.mentions > 0 ? 100 : 0)
        : Math.round(((entry.mentions - prev) / prev) * 100);
      return {
        aspect: entry.aspect,
        title: ASPECT_TITLES[entry.aspect] || `Recurring ${entry.aspect.replace(/_/g, ' ')} complaints`,
        impact: maxWeighted ? Math.round((entry.weighted / maxWeighted) * 100) : 0,
        mentions: entry.mentions,
        share: totalNeg ? Math.round((entry.mentions / totalNeg) * 100) / 100 : 0,
        trend: prev === 0 ? 'new' : trendPct > 0 ? 'worse' : trendPct < 0 ? 'better' : 'steady',
        trendPct,
        quotes: entry.quotes,
        firstSeen: entry.first,
        lastSeen: entry.last,
      };
    })
    .sort((a, b) => b.impact - a.impact);
}

const FIX_SPECIFIC = {
  noise: ['Quiet the rooms at night', 'Fit door seals, add corridor signage, and move late cleaning and deliveries away from guest rooms.'],
  cleanliness: ['Tighten the room checklist', 'Add a photo-based checklist for bathroom, floor, linen and bins, signed by the cleaner before the room is released.'],
  room_condition: ['Run a weekly repair walk', 'Walk every room with a handyman and fix broken lamps, handles, seals and mattresses before check-in.'],
  bathroom: ['Fix bathroom basics first', 'Check drainage, ventilation, shower doors and grout in every room; replace cracked fixtures this week.'],
  bed_comfort: ['Upgrade the sleeping kit', 'Replace sagging mattresses and flat pillows; keep two pillow options per room.'],
  ac_heating: ['Service every AC unit', 'Clean filters, test cooling and heating in each room, and keep a spare remote at reception.'],
  wifi: ['Fix wifi in the rooms', 'Add one mesh access point per floor, test signal in the farthest room, and publish a stable password.'],
  staff_behavior: ['Set a service standard', 'Brief the team on greeting, tone and response time; make the manager handle escalated complaints the same day.'],
  check_in_out: ['Streamline check-in', 'Pre-assign rooms, keep the desk staffed at peak arrival times, and message guests before arrival.'],
  breakfast_food: ['Refresh the breakfast line', 'Add one hot dish, restock until closing time, and check coffee and bread freshness hourly.'],
  value_for_money: ['Explain the value', 'Review pricing against nearby competitors and add one clearly visible inclusion such as breakfast or parking.'],
  safety: ['Fix safety issues today', 'Repair locks and corridor lighting, clear fire exits, and log every safety report with an owner and deadline.'],
  parking: ['Make parking predictable', 'Reserve spaces for guests, share a map before arrival, and keep the gate staffed or automated.'],
  water_hot_water: ['Guarantee hot water', 'Service the boiler, add a backup heater, and tell guests who to call if hot water fails.'],
  amenities_pool_gym: ['Fix or announce amenities', 'Repair broken equipment, clean the pool daily, and clearly state closures before booking.'],
  booking_mismatch: ['Match rooms to bookings', 'Audit listings and photos, confirm room type before arrival, and offer alternatives when the promised room is unavailable.'],
  product_quality: ['Tighten quality checks', 'Inspect a sample from every new batch and stop selling items with stitching, fading or sole defects.'],
  product_availability: ['Fix stock visibility', 'Track fast-moving sizes and colours weekly and reorder before the shelf goes empty.'],
  pricing_value: ['Make pricing transparent', 'Display the final price, remove surprise fees, and mark genuine discounts clearly.'],
  billing_wait_time: ['Open a second billing point', 'Add a mobile billing option or a second counter at peak hours, and test card and UPI machines daily.'],
  store_cleanliness_ambience: ['Reset the store daily', 'Assign a 15-minute morning and evening cleaning round for floors, mirrors, trial rooms and shelves.'],
  returns_refunds: ['Publish a simple return policy', 'Show the return window at billing and process refunds within the promised days without repeat visits.'],
  delivery: ['Tighten delivery promises', 'Share tracking, pack fragile items properly, and call before leaving a parcel at the door.'],
  sizing_fit: ['Fix the size guide', 'Measure each style, publish a size chart, and label pieces that run small or large.'],
  packaging: ['Upgrade packaging', 'Use a rigid box and extra wrap for fragile items; stop using a single thin sheet.'],
  parking_access: ['Help customers park', 'Reserve a few nearby spaces, publish a map, and validate parking at billing.'],
  online_vs_instore_mismatch: ['Align listings with reality', 'Update photos and descriptions, state material and colour accurately, and inspect the item before dispatch.'],
};

const GENERIC_FIXES = [
  ['Assign one owner', 'Give one person responsibility for this issue and a date to report back; review progress in the weekly team meeting.'],
  ['Ask five customers', 'Talk to five recent guests or customers this week about this exact issue and note what they say.'],
];

export function heuristicFixes(aspect) {
  const specific = FIX_SPECIFIC[aspect];
  const items = [];
  if (specific) {
    items.push({ title: specific[0], detail: specific[1], effort: 'low', cost: 'low', impact: 'high' });
  }
  for (const [title, detail] of GENERIC_FIXES) {
    items.push({ title, detail, effort: 'low', cost: 'free', impact: 'medium' });
  }
  return items.slice(0, 3);
}

function fixesPrompt(cause, businessType) {
  return `Owner runs a small ${businessType}. Customers repeatedly report: "${cause.title}".
Evidence quotes:
${cause.quotes.map(q => `- "${q}"`).join('\n')}
Give 3 concrete fixes an owner can do THIS WEEK with low budget. For each: title (max 8 words), detail (1-2 sentences), effort (low|medium|high), cost (free|low|medium), impact (low|medium|high).
Be specific to this evidence. No generic advice like "improve service".
Return JSON only: {"fixes":[{...}]}`;
}

export async function generateFixes(cause, businessType = 'hotel') {
  try {
    const raw = await withTimeout(
      callGemini(fixesPrompt(cause, businessType), 'You are an expert small-business consultant. Return JSON only.'),
      25000
    );
    return fixesSchema.parse(cleanJSON(raw)).fixes;
  } catch {
    return heuristicFixes(cause.aspect);
  }
}

export function headlineFor(cause) {
  if (!cause) return 'Not enough negative feedback this month — nice work.';
  const mentionWord = cause.mentions === 1 ? 'review' : 'reviews';
  return `${cause.title} — mentioned in ${cause.mentions} unhappy ${mentionWord} this month.`;
}
