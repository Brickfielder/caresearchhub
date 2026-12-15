import type { ComponentChildren } from 'preact';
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
import { describePaperFollowUp, recoveryStages } from '~/utils/paperFacets';

const useSearchState = (papers: Paper[]): [SearchState, (next: SearchState) => void] => {
  const defaults = useMemo(() => defaultSearchState(papers), [papers]);
  // Match the static HTML during hydration, then apply incoming URL filters.
  const [state, setState] = useState<SearchState>(defaults);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    setState(parseStateFromUrl(new URL(window.location.href), defaults));
    setInitialized(true);
  }, [defaults]);

  useEffect(() => {
    if (!initialized) return;
    const url = serializeStateToUrl(state, new URL(window.location.href));
    window.history.replaceState({}, '', url.toString());
  }, [state, initialized]);

  return [state, setState];
};

const toggleValue = (values: string[], value: string): string[] =>
  values.includes(value) ? values.filter((v) => v !== value) : [...values, value];

const sources = ({ links }: Paper) =>
  Object.entries({ PubMed: links.pubmed, DOI: links.doi, PMC: links.pmc });

const FacetSection = ({
  title,
  children,
  defaultOpen = false
}: {
  title: string;
  children: ComponentChildren;
  defaultOpen?: boolean;
}) => (
  <details
    class="browse-facet rounded-2xl border border-teal-100/70 bg-teal-50/40 p-3 transition open:bg-white/90 open:shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:open:bg-slate-900"
    open={defaultOpen}
  >
    <summary class="flex cursor-pointer items-center justify-between text-sm font-semibold text-slate-700 transition hover:text-teal-700 dark:text-slate-200 dark:hover:text-teal-200">
      <span>{title}</span>
      <span class="text-xs font-bold uppercase tracking-wide text-teal-500 dark:text-teal-200">
        {'▼'}
      </span>
    </summary>
    <div class="mt-3">{children}</div>
  </details>
);

interface Props {
  recommendations?: number[][];
  papers: Paper[];
}

export default function BrowseClient({ papers, recommendations }: Props) {
  const fuse = useMemo(() => createFuse(papers), [papers]);
  const facets = useMemo(() => buildFacets(papers), [papers]);
  const [state, setState] = useSearchState(papers);
  const visiblePapers = useMemo(() => applySearch(papers, fuse, state), [papers, fuse, state]);
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const yearRange = useMemo(() => {
    const years = Object.keys(facets.years).map((y) => Number.parseInt(y, 10));
    if (!years.length) {
      return [currentYear, currentYear] as [number, number];
    }
    return [Math.min(...years), Math.max(...years)] as [number, number];
  }, [facets.years, currentYear]);

  const handleYearChange = (index: 0 | 1) => (event: Event) => {
    const value = Number.parseInt((event.target as HTMLInputElement).value, 10);
    const next: [number, number] = [...state.years];
    next[index] = value;
    if (next[0] > next[1]) {
      if (index === 0) next[1] = value;
      else next[0] = value;
    }
    setState({ ...state, years: next });
  };

  const updateQuery = (event: Event) => {
    const value = (event.target as HTMLInputElement).value;
    setState({ ...state, query: value });
  };

  const buildFacetList = (
    items: Record<string, number>,
    selected: string[],
    key: keyof Pick<
      SearchState,
      | 'domains'
      | 'settings'
      | 'designs'
      | 'populations'
      | 'recoveryStages'
      | 'countries'
      | 'journals'
    >
  ) => (
    <ul class="space-y-2">
      {(key === 'recoveryStages'
        ? recoveryStages.map(([stage]): [string, number] => [stage, items[stage] ?? 0])
        : Object.entries(items).sort((a, b) => b[1] - a[1])
      ).map(([value, count]) => (
        <li key={value}>
          <label class="flex items-center justify-between gap-2 rounded-2xl border border-transparent px-2 py-1 text-sm text-slate-600 transition hover:border-teal-100 hover:bg-teal-50/60 dark:text-slate-300 dark:hover:border-teal-500/40 dark:hover:bg-teal-900/20">
            <span class="flex items-center">
              <input
                type="checkbox"
                class="mr-2 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 dark:border-slate-600 dark:bg-slate-800 dark:checked:bg-teal-500"
                checked={selected.includes(value)}
                onChange={() =>
                  setState({
                    ...state,
                    [key]: toggleValue(selected, value)
                  })
                }
              />
              {key === 'recoveryStages'
                ? recoveryStages.find(([stage]) => stage === value)?.[1]
                : value}
            </span>
            <span class="text-xs font-semibold text-slate-400 dark:text-slate-500">{count}</span>
          </label>
        </li>
      ))}
    </ul>
  );

  const [chosen, choose] = useState('');
  const [wide, setWide] = useState(false);
  const [reading, setReading] = useState(false);
  const current = visiblePapers.find((p) => p.id === chosen) ?? visiblePapers[0];
  const related = (recommendations?.[papers.findIndex((p) => p.id === current?.id)] ?? []).map(
    (i) => papers[i]
  );
  const followUp = current && describePaperFollowUp(current);
  const reset = () => {
    setState(defaultSearchState(papers));
    choose('');
    setWide(false);
    setReading(false);
  };
  const activeCount =
    state.domains.length +
    state.settings.length +
    state.designs.length +
    state.populations.length +
    state.recoveryStages.length +
    state.countries.length +
    state.journals.length +
    Number(state.years.some((year, i) => year !== yearRange[i]));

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
          onInput={updateQuery}
        />
        <button onClick={reset}>Reset filters</button>
      </div>
      <details class="filter-drawer">
        <summary>Filters {activeCount > 0 && `(${activeCount})`}</summary>
        <div class="evidence-facets rounded-[2rem] border border-slate-200/80 bg-white/95 p-5 shadow-[0_18px_50px_rgba(15,23,42,0.08)] ring-1 ring-slate-100/80 backdrop-blur dark:border-slate-800 dark:bg-slate-900 dark:ring-slate-800/80">
          <div>
            <p class="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Year range</p>
            <div class="space-y-3">
              <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-300">
                <span>{state.years[0]}</span>
                <span>{state.years[1] === currentYear ? 'Current' : state.years[1]}</span>
              </div>
              <div class="space-y-2">
                <input
                  type="range"
                  min={yearRange[0]}
                  max={yearRange[1]}
                  value={state.years[0]}
                  onInput={handleYearChange(0)}
                  aria-label="Start year"
                  class="w-full accent-teal-600"
                />
                <input
                  type="range"
                  min={yearRange[0]}
                  max={yearRange[1]}
                  value={state.years[1]}
                  onInput={handleYearChange(1)}
                  aria-label="End year"
                  class="w-full accent-teal-600"
                />
              </div>
            </div>
          </div>

          <FacetSection title="Domain">
            {buildFacetList(facets.domains, state.domains, 'domains')}
          </FacetSection>

          <FacetSection title="Setting">
            {buildFacetList(facets.settings, state.settings, 'settings')}
          </FacetSection>

          <FacetSection title="Study design">
            {buildFacetList(facets.designs, state.designs, 'designs')}
          </FacetSection>

          <FacetSection title="Population">
            {buildFacetList(facets.populations, state.populations, 'populations')}
          </FacetSection>

          <FacetSection title="Recovery stage">
            <p class="mb-2 text-xs text-slate-600 dark:text-slate-300">
              Matches checked, reported follow-up. A study may span more than one stage. Papers with
              unverified timing are only shown when no stage is selected.
            </p>
            {buildFacetList(facets.recoveryStages, state.recoveryStages, 'recoveryStages')}
          </FacetSection>

          <FacetSection title="Geography">
            {buildFacetList(facets.countries, state.countries, 'countries')}
          </FacetSection>

          <FacetSection title="Journal">
            {buildFacetList(facets.journals, state.journals, 'journals')}
          </FacetSection>
        </div>
      </details>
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
                    onClick={(event) => {
                      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      choose(p.id);
                      setReading(true);
                      requestAnimationFrame(() =>
                        document.getElementById('paper-reader')?.focus({ preventScroll: true })
                      );
                    }}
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
              <a href={getPaperUrl(current)}>Paper &amp; citations</a>
            </div>
            <div class="reading-body">
              <div class="study-line">
                {[current.year, current.journal, current.design, current.setting]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              <h2>
                <a href={getPaperUrl(current)}>{current.title}</a>
              </h2>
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
                    <a class="related-link" key={p.id} href={getPaperUrl(p)}>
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
