import {
  classifyFollowUpTime,
  classifyPopulations,
  classifyRecoveryStages,
  classifyStudyDesign,
  describePaperFollowUp
} from '../src/utils/paperFacets';
import records from '../data/papers.normalized.json';
import followUp from '../data/paper-follow-up.json';
import type { Paper } from '../src/utils/types';

const paper = (title: string, abstract: string): Paper => ({
  id: title,
  title,
  abstract,
  authors: [],
  normalizedAuthors: [],
  journal: 'Test',
  year: 2026,
  links: {},
  isAbstractTruncated: false
});

test('classifies useful researcher-facing facets from paper text', () => {
  const sample = paper(
    'Prospective cohort of cardiac arrest survivors',
    'Patients and family caregivers were assessed at 3 months, 12 months and 2 years.'
  );

  expect(classifyStudyDesign(sample)).toBe('Observational');
  expect(classifyPopulations(sample)).toEqual(['Survivors/patients', 'Family/caregivers']);
  expect(classifyRecoveryStages(sample)).toEqual([]);
});

const byId = new Map((records as Paper[]).map((record) => [record.id, record]));

test.each([
  ['42191078', []],
  ['10.1016/j.resplu.2025.101209', ['early']],
  ['41697682', ['early', 'medium', 'long']],
  ['10.1016/j.ccrj.2026.100212', ['medium', 'long']]
])('matches only reviewed follow-up for %s', (id, expected) => {
  expect(classifyRecoveryStages(byId.get(id)!)).toEqual(expected);
});

test('does not classify vague or planned follow-up', () => {
  expect(
    classifyRecoveryStages(
      paper('A trial protocol for long-term recovery', 'Outcomes will be assessed at 24 months.')
    )
  ).toEqual([]);
});

test('keeps inclusive 3 and 12 month boundaries and matches overlapping windows', () => {
  expect(classifyFollowUpTime({ value: 3, unit: 'month' })).toEqual(['early']);
  expect(classifyFollowUpTime({ value: 90, unit: 'day' })).toEqual(['early']);
  expect(classifyFollowUpTime({ value: 12, unit: 'month' })).toEqual(['medium']);
  expect(classifyFollowUpTime({ value: 1, unit: 'year' })).toEqual(['medium']);
  expect(classifyFollowUpTime({ value: 13, unit: 'month' })).toEqual(['long']);
  expect(classifyFollowUpTime({ value: 3, through: 6, unit: 'month' })).toEqual([
    'early',
    'medium'
  ]);
});

test('shows actual reported timepoints and reference event', () => {
  expect(describePaperFollowUp(byId.get('41697682')!)).toBe(
    '1 month, 6 months, 24 months (after randomisation)'
  );
});

test('follow-up metadata links to real papers and contains valid ordered intervals', () => {
  Object.entries(followUp).forEach(([id, entry]) => {
    expect(byId.has(id)).toBe(true);
    expect(entry.timepoints.length).toBeGreaterThan(0);
    for (const time of entry.timepoints) {
      expect(['day', 'week', 'month', 'year']).toContain(time.unit);
      expect(Number.isFinite(time.value) && time.value > 0).toBe(true);
      if ('through' in time && time.through !== undefined) {
        expect(Number.isFinite(time.through) && time.through >= time.value).toBe(true);
      }
    }
  });
});
