import type { ReactNode } from 'react';

/** **bold** and [words](https://...) inside one line of text. */
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g).filter(Boolean).map((p, i) => {
    const b = /^\*\*([^*]+)\*\*$/.exec(p);
    if (b) return <strong key={i}>{b[1]}</strong>;
    const a = /^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/.exec(p);
    if (a) return <a key={i} href={a[2]} target="_blank" rel="noreferrer" className="text-primary underline">{a[1]}</a>;
    return p;
  });
}

/** Plain renderer for the author's notes: headings, bullets, paragraphs, bold and links. */
export function NoteText({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {blocks.map((b, i) => {
        const out: ReactNode[] = [];
        let list: string[] = [];
        let para: string[] = [];
        const flush = () => {
          if (para.length) out.push(<p key={`p${out.length}`}>{inline(para.join(' '))}</p>);
          if (list.length) out.push(<ul key={`l${out.length}`} className="list-disc space-y-1 pl-5">{list.map((l, n) => <li key={n}>{inline(l)}</li>)}</ul>);
          para = [];
          list = [];
        };
        b.split('\n').forEach((raw) => {
          const l = raw.trim();
          const h = /^#{1,4}\s+(.*)$/.exec(l);
          if (h) { flush(); out.push(<h3 key={`h${out.length}`} className="text-base font-semibold">{inline(h[1])}</h3>); }
          else if (/^[-*]\s+/.test(l)) { if (para.length) flush(); list.push(l.replace(/^[-*]\s+/, '')); }
          else { if (list.length) flush(); para.push(l); }
        });
        flush();
        return <div key={i} className="space-y-2">{out}</div>;
      })}
    </div>
  );
}
