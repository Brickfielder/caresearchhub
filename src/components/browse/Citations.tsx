import { useState } from 'preact/hooks';
import type { Paper } from '~/utils/types';
export default function Citations({ paper }: { paper: Paper }) {
  const [message, setMessage] = useState('');
  const makeCitation = (style: 'apa' | 'vancouver') => {
    const authors = paper.normalizedAuthors.join(style === 'apa' ? ', ' : ', ');
    const year = paper.year;
    if (style === 'apa') {
      return `${authors} (${year}). ${paper.title}. ${paper.journal}.`;
    }
    return `${authors}. ${paper.title}. ${paper.journal}. ${year}.`;
  };

  const makeBibtex = () =>
    `@article{${paper.id},\n  title={${paper.title}},\n  author={${paper.normalizedAuthors.join(' and ')}},\n  journal={${paper.journal}},\n  year={${paper.year}},\n  doi={${paper.doi ?? ''}}\n}`;

  const makeRis = () =>
    `TY  - JOUR\nTI  - ${paper.title}\nAU  - ${paper.normalizedAuthors.join('\nAU  - ')}\nPY  - ${paper.year}\nJO  - ${paper.journal}\nDO  - ${paper.doi ?? ''}\nER  - `;

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Copied');
    } catch {
      setMessage('Select and copy the citation below.');
    }
  }
  return (
    <details id="citations" onToggle={() => setMessage('')}>
      <summary>Cite this paper</summary>
      <div class="study-links">
        <button onClick={() => copy(makeCitation('apa'))}>Copy APA</button>
        <button onClick={() => copy(makeCitation('vancouver'))}>Copy Vancouver</button>
        <button onClick={() => copy(makeBibtex())}>Copy BibTeX</button>
        <a
          download={paper.id + '.ris'}
          href={
            'data:application/x-research-info-systems;charset=utf-8,' +
            encodeURIComponent(makeRis())
          }
        >
          Download RIS
        </a>
      </div>
      <small role="status">{message}</small>
      <small>{makeCitation('apa')}</small>
    </details>
  );
}
