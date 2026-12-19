export function DocPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="doc-page prose">
      <h1 className="page-title">{title}</h1>
      {children}
    </article>
  );
}
