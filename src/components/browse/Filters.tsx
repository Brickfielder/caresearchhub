import { useEffect, useRef, useState } from 'preact/hooks';
import type { SearchState } from '~/utils/types';
import type { FacetBuckets } from '~/utils/search';
import { recoveryStages } from '~/utils/paperFacets';

const labels = {
  years: 'Year',
  domains: 'Domain',
  settings: 'Setting',
  designs: 'Study design',
  populations: 'Population',
  recoveryStages: 'Recovery stage',
  countries: 'Geography',
  journals: 'Journal'
};
type Key = keyof typeof labels;
const keys = Object.keys(labels) as Key[];
const label = (key: Key, value: string) =>
  key === 'recoveryStages' ? (recoveryStages.find(([id]) => id === value)?.[1] ?? value) : value;

interface Props {
  state: SearchState;
  defaults: SearchState;
  facets: FacetBuckets;
  update: (state: SearchState) => void;
  count: number;
}

function Options({
  state,
  defaults,
  facets,
  update,
  field,
  done
}: Props & { field: Key; done: () => void }) {
  const [query, search] = useState('');
  const searchable = field === 'countries' || field === 'journals';
  const [initial] = useState(() => new Set<string>(field === 'years' ? [] : state[field]));
  const [min, max] = defaults.years;
  const values =
    field === 'years'
      ? []
      : Object.keys(facets[field])
          .filter((value) => value.toLowerCase().includes(query.trim().toLowerCase()))
          .sort((a, b) =>
            searchable
              ? Number(initial.has(b)) - Number(initial.has(a)) || a.localeCompare(b)
              : field === 'recoveryStages'
                ? recoveryStages.findIndex(([k]) => k === a) -
                  recoveryStages.findIndex(([k]) => k === b)
                : facets[field][b] - facets[field][a]
          );
  const placeholder = field === 'countries' ? 'Search countries' : 'Search journals';
  return (
    <div class="facet-options">
      {searchable && (
        <input
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onInput={(event) => search(event.currentTarget.value)}
        />
      )}
      {field === 'recoveryStages' && (
        <small>Only verified follow-up times are included. A paper may cover several stages.</small>
      )}
      {field === 'years' ? (
        <>
          <div class="year-pair">
            {['From', 'To'].map((text, i) => (
              <label key={text}>
                {text}
                <select
                  value={state.years[i]}
                  onChange={(event) => {
                    const year = Number(event.currentTarget.value);
                    update({
                      ...state,
                      years:
                        i === 0
                          ? [year, Math.max(year, state.years[1])]
                          : [Math.min(year, state.years[0]), year]
                    });
                  }}
                >
                  {Array.from({ length: max - min + 1 }, (_, j) => (
                    <option key={j} value={max - j}>
                      {max - j}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div class="year-pair">
            {[5, 10].map((n) => (
              <button
                key={n}
                onClick={() => update({ ...state, years: [Math.max(min, max - n + 1), max] })}
              >
                Last {n} years
              </button>
            ))}
          </div>
        </>
      ) : (
        <div class="choice-list" key={query}>
          {!values.length && <small>No matching options</small>}
          {values.map((value) => {
            const selected = state[field];
            const checked = selected.includes(value);
            const toggle = () =>
              update({
                ...state,
                [field]: checked ? selected.filter((v) => v !== value) : [...selected, value]
              });
            const content = (
              <>
                <span>{label(field, value)}</span>
                <small>{facets[field][value]}</small>
              </>
            );
            return field === 'settings' || field === 'recoveryStages' ? (
              <button key={value} aria-pressed={checked} onClick={toggle}>
                {content}
              </button>
            ) : (
              <label key={value}>
                <input type="checkbox" checked={checked} onChange={toggle} />
                {content}
              </label>
            );
          })}
        </div>
      )}
      <div class="facet-actions">
        <button
          onClick={() => {
            search('');
            update({ ...state, [field]: defaults[field] });
          }}
        >
          Clear
        </button>
        <button onClick={done}>Done</button>
      </div>
    </div>
  );
}

export default function Filters(props: Props) {
  const { state, defaults, update, count } = props;
  const [open, setOpen] = useState<Key | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const close = () => {
    bar.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus();
    setOpen(null);
  };
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!bar.current?.contains(event.target as Node) && !sheet.current?.open) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !sheet.current?.open) close();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const selected = (key: Key) =>
    key === 'years'
      ? state.years.some((y, i) => y !== defaults.years[i])
        ? [state.years.join('–')]
        : []
      : state[key];
  const tags = keys.flatMap((key) =>
    selected(key).map((value) => (
      <button
        key={key + value}
        onClick={() =>
          update({
            ...state,
            [key]: key === 'years' ? defaults.years : selected(key).filter((v) => v !== value)
          })
        }
      >
        {label(key, value)} ×
      </button>
    ))
  );
  if (state.quickFilter)
    tags.push(
      <button key="quick" onClick={() => update({ ...state, quickFilter: defaults.quickFilter })}>
        {state.quickFilter} ×
      </button>
    );
  const controls = (mobile: boolean) =>
    keys.map((key) => {
      const expanded = open === key;
      const n = selected(key).length;
      return (
        <div key={key} class="facet">
          <button
            aria-expanded={expanded}
            data-active={n > 0}
            onClick={() => setOpen(expanded ? null : key)}
          >
            {labels[key]}
            {n > 0 && ' (' + n + ')'}
          </button>
          {expanded && mobile === Boolean(sheet.current?.open) && (
            <Options
              {...props}
              field={key}
              done={() => (mobile ? sheet.current?.close() : close())}
            />
          )}
        </div>
      );
    });
  return (
    <div class="filter-strip">
      <div class="facet-bar" ref={bar}>
        {controls(false)}
      </div>
      <button
        class="mobile-filter"
        onClick={() => {
          setOpen(null);
          sheet.current?.showModal();
        }}
      >
        Filters{tags.length > 0 && ' (' + tags.length + ')'}
      </button>
      <dialog ref={sheet} aria-label="Filters" onClose={() => setOpen(null)}>
        <div class="facet-actions">
          <strong>Filters</strong>
          <button onClick={() => sheet.current?.close()}>Show {count} papers</button>
        </div>
        {controls(true)}
      </dialog>
      {tags.length > 0 && (
        <div class="filter-tags">
          {tags}
          <button onClick={() => update({ ...defaults, query: state.query })}>Clear all</button>
        </div>
      )}
    </div>
  );
}
