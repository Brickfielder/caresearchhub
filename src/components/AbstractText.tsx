import { sections } from '~/utils/sections';

export default function AbstractText({
  text,
  prefix,
  jump = false
}: {
  text: string;
  prefix: string;
  jump?: boolean;
}) {
  const parts = sections(text);
  if (!parts.length) return <p>No abstract available in the Hub.</p>;
  return (
    <div class="hub-abstract">
      {jump && parts.filter((p) => p.title).length > 1 && (
        <nav aria-label="Abstract sections">
          {parts.map(
            ({ title }, i) =>
              title &&
              title.toLowerCase() !== 'source' && (
                <a key={i} href={`#${prefix}-${i}`}>
                  {title}
                </a>
              )
          )}
        </nav>
      )}
      {parts.map(({ title, text }, i) => (
        <div class={title.toLowerCase() === 'source' ? 'source-note' : ''} key={i}>
          {title && <h3 id={`${prefix}-${i}`}>{title}</h3>}
          <p>{text}</p>
        </div>
      ))}
    </div>
  );
}
