import { Layout } from '../components/Layout';

export function PageShell({
  title,
  role,
  owner,
  description,
}: {
  title: string;
  role: string;
  owner: 'Person A' | 'Person B';
  description: string;
}) {
  return (
    <Layout>
      <div className="rounded-vault border border-line bg-panel p-6 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-display font-semibold">{title}</h1>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full border border-line text-cyan">
            {role} · {owner}
          </span>
        </div>
        <p className="text-sm text-muted">{description}</p>
        <div className="pt-2 text-xs font-mono text-muted">
          P0 Skeleton Shell — implementation scheduled in P1–X4.
        </div>
      </div>
    </Layout>
  );
}
