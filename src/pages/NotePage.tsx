import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { NOTES } from '@/content/notes';
import { Card } from '@/components/ui/Card';
import { NoteText } from '@/components/ui/NoteText';
import { TopicIcon } from '@/components/ui/TopicIcon';
import NotFound from './NotFound';

export default function NotePage({ id }: { id: string }) {
  const n = NOTES.find((x) => x.id === id);
  if (!n) return <NotFound />;
  const row = (l: { label: string; url: string }) => (
    <li key={l.url}>
      <a href={l.url} target="_blank" rel="noreferrer" className="flex items-start gap-2 p-3 text-sm font-medium text-primary hover:bg-muted">
        <ExternalLink className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span className="min-w-0">{l.label}</span>
      </a>
    </li>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/learn" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All topics</Link>
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: `hsl(${n.hue} 70% 50% / .15)` }}>
          <TopicIcon name={n.icon} className="h-7 w-7" style={{ color: `hsl(${n.hue} 65% 45%)` }} />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{n.name}</h1>
          <p className="text-muted-foreground">Official guidelines and the author's notes</p>
        </div>
      </div>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Guidelines</h2>
        <ul className="divide-y overflow-hidden rounded-2xl border">{n.links.map(row)}</ul>
      </section>
      {n.more && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Related</h2>
          <ul className="divide-y overflow-hidden rounded-2xl border">{n.more.map(row)}</ul>
        </section>
      )}
      <section>
        <h2 className="mb-2 text-lg font-semibold">Notes</h2>
        {n.text ? <Card className="p-4 sm:p-5"><NoteText text={n.text} /></Card> : <Card className="p-5 text-sm text-muted-foreground">Notes to be added by the author.</Card>}
      </section>
    </div>
  );
}
