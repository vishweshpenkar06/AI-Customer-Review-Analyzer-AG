import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { aggregateCauses, heuristicAnalyze } from '../services/causeEngine.js';

describe('cause aggregation', () => {
  const now = Date.parse('2026-06-30T00:00:00Z');
  const rows = [
    { review_id: 'a', aspect: 'noise', mood: 'negative', severity: 3, evidence: 'Traffic kept us up until midnight.', review_date: '2026-06-25' },
    { review_id: 'b', aspect: 'noise', mood: 'negative', severity: 2, evidence: 'The walls are paper thin.', review_date: '2026-06-10' },
    { review_id: 'c', aspect: 'cleanliness', mood: 'negative', severity: 1, evidence: 'The bin had not been emptied.', review_date: '2026-06-20' },
    { review_id: 'd', aspect: 'noise', mood: 'negative', severity: 1, evidence: 'Some corridor noise at night.', review_date: '2026-05-10' },
    { review_id: 'e', aspect: 'noise', mood: 'positive', severity: 1, evidence: 'The room was quiet.', review_date: '2026-06-22' },
  ];

  it('ranks by weighted impact and ignores positive aspects', () => {
    const causes = aggregateCauses(rows, 30, now);
    assert.equal(causes.length, 2);
    assert.equal(causes[0].aspect, 'noise');
    assert.equal(causes[0].impact, 100);
    assert.equal(causes[0].mentions, 2, 'previous-window mentions stay out of the current count');
    assert.equal(causes[1].aspect, 'cleanliness');
    assert.ok(causes[1].impact < causes[0].impact);
  });

  it('computes share, trend and quotes', () => {
    const [noise] = aggregateCauses(rows, 30, now);
    assert.equal(noise.trend, 'worse');
    assert.equal(noise.trendPct, 100);
    assert.ok(noise.share > 0 && noise.share <= 1);
    assert.equal(noise.quotes.length, 2);
    assert.equal(noise.firstSeen, '2026-06-10');
    assert.equal(noise.lastSeen, '2026-06-25');
  });

  it('returns nothing when there are no negative aspects', () => {
    assert.deepEqual(aggregateCauses([rows[4]], 30, now), []);
  });
});

describe('heuristic analyzer (no AI key)', () => {
  it('extracts verbatim evidence and flags negative aspects', () => {
    const review = {
      id: 'r1',
      raw_text: 'The room was very noisy at night and the wifi did not work.',
      star_rating: 2,
    };
    const analysis = heuristicAnalyze(review, 'hotel');
    assert.equal(analysis.overall, 'unhappy');
    assert.equal(analysis.needs_reply, true);
    assert.ok(analysis.aspects.length >= 2);
    for (const aspect of analysis.aspects) {
      assert.ok(review.raw_text.includes(aspect.evidence), 'evidence must be a verbatim substring');
      assert.equal(aspect.mood, 'negative');
      assert.ok(aspect.severity >= 1 && aspect.severity <= 3);
    }
    assert.ok(analysis.aspects.some(a => a.aspect === 'noise'));
  });

  it('marks safety and hygiene mentions urgent', () => {
    const review = {
      id: 'r2',
      raw_text: 'There was a cockroach in the bathroom and the door lock was broken.',
      star_rating: 1,
    };
    const analysis = heuristicAnalyze(review, 'hotel');
    assert.equal(analysis.urgent, true);
    assert.ok(analysis.urgent_reason);
    assert.ok(analysis.aspects.some(a => a.severity === 3));
  });

  it('treats mostly positive reviews as happy', () => {
    const review = {
      id: 'r3',
      raw_text: 'Spotless room and the staff were friendly. The bed was comfortable.',
      star_rating: 5,
    };
    const analysis = heuristicAnalyze(review, 'hotel');
    assert.equal(analysis.overall, 'happy');
    assert.equal(analysis.needs_reply, false);
  });
});

describe('golden heuristic fixtures', () => {
  const GOLDEN = [
    { text: 'The road-facing room was so loud we barely slept. Traffic continued past midnight.', rating: 1, aspect: 'noise', overall: 'unhappy' },
    { text: 'No hot water in the evening. The shower was cold.', rating: 1, aspect: 'water_hot_water', overall: 'unhappy' },
    { text: 'Cockroach in the bathroom. We checked out a day early.', rating: 1, aspect: 'cleanliness', overall: 'unhappy' },
    { text: 'Wifi kept dropping and was unusable for a work call.', rating: 1, aspect: 'wifi', overall: 'unhappy' },
    { text: 'Breakfast was cold and limited. Only toast and tea were left.', rating: 2, aspect: 'breakfast_food', overall: 'unhappy' },
    { text: 'The receptionist was dismissive when we reported the broken shower.', rating: 1, aspect: 'staff_behavior', overall: 'unhappy' },
    { text: 'No parking on site and the nearby lot was full.', rating: 2, aspect: 'parking', overall: 'unhappy' },
    { text: 'Paid premium rates for a damp room. Poor value.', rating: 2, aspect: 'value_for_money', overall: 'unhappy' },
    { text: 'Spotless room and the staff were friendly. The bed was comfortable.', rating: 5, aspect: null, overall: 'happy' },
  ];

  for (const [index, fixture] of GOLDEN.entries()) {
    it(`golden ${index + 1}: ${fixture.aspect || 'positive'}`, () => {
      const analysis = heuristicAnalyze(
        { id: `golden-${index}`, raw_text: fixture.text, star_rating: fixture.rating },
        'hotel'
      );
      assert.equal(analysis.overall, fixture.overall);
      if (fixture.aspect) {
        assert.ok(
          analysis.aspects.some(a => a.aspect === fixture.aspect),
          `expected ${fixture.aspect} in ${analysis.aspects.map(a => a.aspect).join(', ')}`
        );
      }
      for (const aspect of analysis.aspects) {
        assert.ok(fixture.text.includes(aspect.evidence), 'evidence must be verbatim');
      }
    });
  }
});
