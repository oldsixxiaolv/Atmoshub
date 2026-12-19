import { renderMarkdown } from "@/lib/markdown";

export function MarkdownBody({ source }: { source: string }) {
  return <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(source) }} />;
}
