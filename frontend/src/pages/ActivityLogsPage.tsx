import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, PaginationBar } from '@/components/shared/StatusBadge';
import { PageHeader, SubNavTabs } from '@/components/shared/PageHeader';
import { useGetActivityLogsQuery } from '@/services/api';

export function ActivityLogsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { data: res, isLoading } = useGetActivityLogsQuery({ page, limit: 25 });
  const logs = res?.data ?? [];
  const meta = res?.meta;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.activityLogs')}
        subtitle="Complete immutable audit trail of financial and administrative actions."
      />

      <SubNavTabs
        items={[
          { to: '/settings', label: t('nav.settings') },
          { to: '/users', label: t('nav.users') },
          { to: '/activity-logs', label: t('nav.activityLogs') },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity logged yet"
          description="User actions, debt entries, payments, and reversals will be audited here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((l: any) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{l.actorName}</p>
                      <p className="text-[11px] text-muted-foreground">{l.actorRole}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral">{l.action}</Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{l.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {meta && (
            <PaginationBar
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={setPage}
            />
          )}
        </Card>
      )}
    </div>
  );
}
