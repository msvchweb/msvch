import type { ReactNode } from "react";

// Keep balanced parentheses in URLs, including links to wiki pages.
const links = /\[([^\[\]\r\n]+)\]\((https?:\/\/(?:[^\s()<>"']|\([^\s()<>]*\))+)\)|https?:\/\/(?:[^\s()<>"'\[\]]|\([^\s()<>]*\))+/gi;

export function BoardText({ children }: { children: string }) {
  const nodes: ReactNode[] = [];
  let offset = 0;
  for (const match of children.matchAll(links)) {
    const [raw, label, destination] = match;
    const href = destination ?? raw.replace(/[.,!?;:…。。，！？]+$/u, "");
    try {
      new URL(href);
    } catch {
      continue;
    }
    nodes.push(children.slice(offset, match.index));
    nodes.push(
      <a
        key={match.index}
        href={href}
        title={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-700 underline underline-offset-2 [overflow-wrap:anywhere]"
      >
        {label ?? href}
      </a>,
    );
    offset = match.index + (destination ? raw.length : href.length);
  }
  nodes.push(children.slice(offset));
  return <>{nodes}</>;
}
