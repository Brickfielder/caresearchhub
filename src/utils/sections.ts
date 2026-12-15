export interface Part {
  title: string;
  text: string;
}

// Only use explicit source labels. Never infer a section from its prose.
const label =
  /(?:^|\n|[.!?]\s+)([ \t]*)(background and aims?|background|introduction|objectives?|aims?|purpose|methods? and results|materials and methods|patients and methods|methods?|design|setting|participants|main outcome measures|results?|findings|discussion|conclusions? and relevance|conclusions?|interpretation|trial registration|funding|source)(?:[ \t]*:|[ \t]*(?=\r?\n))/gi;

export function sections(text: string): Part[] {
  const parts: Part[] = [];
  let start = 0;
  let title = '';
  const append = (end: number) => {
    const body = text.slice(start, end).trim();
    if (body || title) parts.push({ title, text: body });
  };
  for (const match of text.matchAll(label)) {
    const name = match[2];
    const offset = match.index! + match[0].lastIndexOf(name);
    if (
      offset &&
      !/^[ \t]*$/.test(text.slice(text.lastIndexOf('\n', offset - 1) + 1, offset)) &&
      (!match[0].endsWith(':') || /^[a-z]/.test(name))
    )
      continue;
    append(offset);
    title = name === name.toUpperCase() ? name[0] + name.slice(1).toLowerCase() : name;
    start = match.index! + match[0].length;
    if (title.toLowerCase() === 'source') break;
  }
  append(text.length);
  return parts;
}
