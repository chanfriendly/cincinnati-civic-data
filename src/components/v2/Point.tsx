/** One thing to know, as a sentence you can open for the rest of it. */
export default function Point({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="point">
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}
