import { sections } from '../src/utils/sections';

test('splits explicit labels but leaves prose and provenance intact', () => {
  expect(
    sections('Aim\nOne. METHODS: Two.\nRESULTS: Three.\n\nSource: DOI. Methods: note')
  ).toEqual([
    { title: 'Aim', text: 'One.' },
    { title: 'Methods', text: 'Two.' },
    { title: 'Results', text: 'Three.' },
    { title: 'Source', text: 'DOI. Methods: note' }
  ]);
  expect(sections('We discuss the results: no change.')).toEqual([
    { title: '', text: 'We discuss the results: no change.' }
  ]);
  expect(sections('')).toEqual([]);
});
