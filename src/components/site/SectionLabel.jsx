export default function SectionLabel({ index, children }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-2 w-2 shrink-0 bg-primary" />
      {index ? <span className="micro font-bold text-foreground">{index}</span> : null}
      <span className="micro font-bold text-muted-foreground">{children}</span>
      <span className="h-0.5 flex-1 bg-border" />
    </div>
  );
}
