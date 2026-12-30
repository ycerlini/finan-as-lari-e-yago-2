'use client';
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="backdrop" onClick={onClose}>
      <section className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="row between"><h2>{title}</h2><button className="link" onClick={onClose}>Fechar</button></header>
        {children}
      </section>
    </div>
  );
}
