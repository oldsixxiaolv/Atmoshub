import { marked } from "marked";
import DOMPurify from "isomorphic-dompurify";

marked.setOptions({ gfm: true, breaks: true });

export function renderMarkdown(source: string): string {
  let raw = "";
  try {
    raw = marked.parse(source, { async: false }) as string;
  } catch {
    raw = source.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
  }
  return DOMPurify.sanitize(raw, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "em", "code", "pre", "blockquote", "ul", "ol", "li",
      "h1", "h2", "h3", "h4", "a", "img", "hr", "table", "thead", "tbody", "tr", "th", "td",
    ],
    ALLOWED_ATTR: ["href", "src", "alt", "title", "class"],
    ALLOW_DATA_ATTR: false,
  });
}

export function countLinks(source: string): number {
  const matches = source.match(/https?:\/\/[^\s)]+/g);
  return matches?.length ?? 0;
}

export function countImages(source: string): number {
  const md = source.match(/!\[[^\]]*]\([^)]+\)/g)?.length ?? 0;
  const html = source.match(/<img\b/gi)?.length ?? 0;
  return md + html;
}

export function extractMentions(source: string): string[] {
  const found = source.match(/@([A-Za-z0-9_\u4e00-\u9fff-]{2,32})/g) ?? [];
  return [...new Set(found.map((m) => m.slice(1)))];
}
