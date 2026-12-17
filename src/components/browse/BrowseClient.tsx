import Filters from './Filters';
import Citations from './Citations';
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  applySearch,
  buildFacets,
  createFuse,
  defaultSearchState,
  parseStateFromUrl,
  serializeStateToUrl
} from '~/utils/search';
import type { Paper, SearchState } from '~/utils/types';
import AbstractText from '../AbstractText';
import { getPaperUrl } from '~/utils/format';
import { describePaperFollowUp } from '~/utils/paperFacets';

const sources = ({ links }: Paper) =>
  Object.entries({ PubMed: links.pubmed, DOI: links.doi, PMC: links.pmc });

interface Props {
  recommendations?: number[][];
  papers: Paper[];
}

export default function BrowseClient({ papers, recommendations }: Props) {
  const fuse = useMemo(() => createFuse(papers), [papers]);
  const facets = useMemo(() => buildFacets(papers), [papers]);
  const defaults = useMemo(() => defaultSearchState(papers), [papers]);
  const [state, setState] = useState(defaults);
  const visiblePapers = useMemo(() => applySearch(papers, fuse, state), [papers, fuse, state]);
  const [chosen, choose] = useState('');
  const [wide, setWide] = useState(false);
  const [reading, setReading] = useState(false);
  useEffect(() => {
    function restore() {
      const url = new URL(window.location.href);
      const id = url.searchParams.get('paper') ?? '';
      setState(parseStateFromUrl(url, defaults));
      choose(id);
      setReading(Boolean(id));
    }
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [defaults]);

  const current = papers.find((p) => p.id === chosen) ?? visiblePapers[0];
  const outside = current && !visiblePapers.includes(current);
  const update = (next: SearchState) => {
    const url = serializeStateToUrl(next, new URL(window.location.href));
    url.hash = '';
    if (chosen && !applySearch(papers, fuse, next).some((p) => p.id === chosen)) {
      choose('');
      url.searchParams.delete('paper');
      setReading(false);
      setWide(false);
    }
    setState(next);
    window.history.replaceState(window.history.state, '', url);
  };
  const openPaper = (paper: Paper) => (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    const url = new URL(window.location.href);
    url.hash = '';
    url.searchParams.set('paper', paper.id);
    if (url.href !== window.location.href) window.history.pushState({}, '', url);
    choose(paper.id);
    setReading(true);
    requestAnimationFrame(() => {
      const reader = document.getElementById('paper-reader');
      if (reader) {
        reader.scrollTop = 0;
        reader.focus({ preventScroll: true });
      }
    });
  };
  const related = (recommendations?.[papers.findIndex((p) => p.id === current?.id)] ?? []).map(
    (i) => papers[i]
  );
  const followUp = current && describePaperFollowUp(current);
  const reset = () => {
    update(defaults);
    const url = new URL(window.location.href);
    url.searchParams.delete('paper');
    window.history.replaceState({}, '', url);
    choose('');
    setWide(false);
    setReading(false);
  };

  return (
    <div class={`evidence ${reading && current ? 'reading' : ''} ${wide && current ? 'wide' : ''}`}>
      <div class="search-line">
        <h1>Search papers</h1>
        <input
          type="search"
          id="search"
          aria-label="Search papers"
          placeholder="Search by title, abstract, keywords, or author"
          value={state.query}
          onInput={(event) => update({ ...state, query: event.currentTarget.value })}
        />
        <button onClick={reset}>Reset search</button>
      </div>
      <Filters
        state={state}
        defaults={defaults}
        facets={facets}
        update={update}
        count={visiblePapers.length}
      />
      {!current ? (
        <p role="status">No papers match. Try another search or reset the filters.</p>
      ) : (
        <div class="split-reader">
          <section class="matches" aria-label="Search results" key={JSON.stringify(state)}>
            <div class="reader-tools">
              <strong role="status">{visiblePapers.length} papers</strong>
              <small>Relevance, then year</small>
            </div>
            {visiblePapers.map((p) => (
              <article key={p.id} class="paper-card result-row" data-selected={current.id === p.id}>
                <span>
                  {p.journal} · {p.year}
                </span>
                <h2 class="paper-card-title">
                  <a
                    href={getPaperUrl(p)}
                    aria-current={current.id === p.id ? 'true' : undefined}
                    onClick={openPaper(p)}
                  >
                    {p.title}
                  </a>
                </h2>
                <small>
                  {p.normalizedAuthors[0]}
                  {p.normalizedAuthors.length > 1 && ' et al.'}
                </small>
                {state.recoveryStages.length > 0 && describePaperFollowUp(p) && (
                  <small>Follow-up: {describePaperFollowUp(p)}</small>
                )}
                <div class="row-links">
                  {sources(p).map(
                    ([name, href]) =>
                      href && (
                        <a key={name} href={href} target="_blank" rel="noreferrer">
                          {name}
                        </a>
                      )
                  )}
                </div>
              </article>
            ))}
          </section>
          <article id="paper-reader" tabIndex={-1} key={current.id} aria-label={current.title}>
            <div class="reader-tools">
              <button
                class="to-list"
                onClick={() => {
                  setReading(false);
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLAnchorElement>('.result-row a[aria-current]')
                      ?.focus()
                  );
                }}
              >
                ‹ Results
              </button>
              <button class="expand" onClick={() => setWide(!wide)}>
                {wide ? '← Show list' : 'Focus view'}
              </button>
              {related.length > 0 && (
                <a href="#reader-related">Related papers ({related.length})</a>
              )}
              <a href={getPaperUrl(current)} onClick={openPaper(current)}>
                Permalink
              </a>
            </div>
            <div class="reading-body">
              {outside && (
                <p role="status">
                  This paper is outside your current results.{' '}
                  {visiblePapers[0] && (
                    <button onClick={openPaper(visiblePapers[0])}>Return to results</button>
                  )}
                </p>
              )}
              <div class="study-line">
                {[current.year, current.journal, current.design, current.setting]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              <h2>{current.title}</h2>
              <p>{current.normalizedAuthors.join(', ')}</p>
              {followUp && <p>Follow-up: {followUp}</p>}
              <div class="study-links">
                {current.domains?.map((d) => (
                  <span key={d}>{d}</span>
                ))}
                {current.links.pubmed && (
                  <a href={current.links.pubmed} target="_blank" rel="noreferrer">
                    PubMed ↗
                  </a>
                )}
                {current.links.doi && (
                  <a href={current.links.doi} target="_blank" rel="noreferrer">
                    DOI ↗
                  </a>
                )}
                {current.links.pmc && (
                  <a href={current.links.pmc} target="_blank" rel="noreferrer">
                    PMC ↗
                  </a>
                )}
              </div>
              <Citations paper={current} />
              {current.correction && (
                <a href={`https://doi.org/${current.correction.doi}`}>Read the correction</a>
              )}
              <h2 class="reader-heading">Abstract</h2>
              <AbstractText text={current.abstract} prefix="reader" jump />
              {current.isAbstractTruncated && <small>Abstract truncated</small>}
              {related.length > 0 && (
                <>
                  <h2 class="reader-heading" id="reader-related">
                    Related papers
                  </h2>
                  {related.map((p) => (
                    <a class="related-link" key={p.id} href={getPaperUrl(p)} onClick={openPaper(p)}>
                      {p.title}
                      <small>
                        {p.journal} · {p.year}
                      </small>
                    </a>
                  ))}
                </>
              )}
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
