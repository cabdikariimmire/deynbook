import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader, SubNavTabs } from '@/components/shared/PageHeader';
import { WhatsAppReminderDialog } from '@/components/forms/WhatsAppReminderDialog';
import {
  useGetMeQuery,
  useGetReminderCandidatesQuery,
  useGetRemindersQuery,
} from '@/services/api';
import { formatMoney } from '@/utils/money';

export function RemindersPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const { data: candRes, isLoading: loadingCand } = useGetReminderCandidatesQuery();
  const { data: histRes, isLoading: loadingHist } = useGetRemindersQuery({ limit: 40 });

  const [waTarget, setWaTarget] = useState<any>(null);

  const candidates = candRes?.data?.candidates ?? [];
  const history = histRes?.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.reminders')}
        subtitle="Review and launch WhatsApp click-to-chat reminders for upcoming and overdue debts."
      />

      <SubNavTabs
        items={[
          { to: '/debts', label: t('nav.debts') },
          { to: '/overdue', label: t('nav.overdue') },
          { to: '/reminders', label: t('nav.reminders') },
        ]}
      />

      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">Actionable Queue ({candidates.length})</TabsTrigger>
          <TabsTrigger value="history">Reminder History ({history.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="queue">
          {loadingCand ? (
            <Skeleton className="h-56 rounded-2xl" />
          ) : candidates.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No reminders due right now"
              description="Upcoming deadlines and overdue debts will automatically queue here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {candidates.map((c: any) => (
                <Card key={c.debtId} className="p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/customers/${c.customerId}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {c.customerName}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {c.customerCode} • {c.customerPhone} • {c.debtCode}
                      </p>
                    </div>
                    <StatusBadge status={c.type} />
                  </div>

                  <p className="rounded-xl bg-secondary/50 p-3 text-xs text-muted-foreground">
                    {c.suggestedMessage}
                  </p>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span>
                      Due {c.dueDateLocal}{' '}
                      <strong className="tabular-nums text-foreground">
                        ({formatMoney(c.customerOutstandingMinor, currency, minorDigits)})
                      </strong>
                    </span>
                    <Button
                      size="sm"
                      onClick={() =>
                        setWaTarget({
                          customer: {
                            id: c.customerId,
                            fullName: c.customerName,
                            phone: c.customerPhone,
                            outstandingBalanceMinor: c.customerOutstandingMinor,
                          },
                          debtId: c.debtId,
                          type: c.type,
                        })
                      }
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Review &amp; Send
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history">
          {loadingHist ? (
            <Skeleton className="h-56 rounded-2xl" />
          ) : history.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No reminder history yet"
              description="Logged WhatsApp reminders appear here after user review."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Balance Snapshot</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Reviewed By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.map((r: any) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {new Date(r.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-medium">{r.customerName}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.type} />
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatMoney(r.remainingBalanceMinor, currency, minorDigits)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{r.reviewedByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <WhatsAppReminderDialog
        open={Boolean(waTarget)}
        onOpenChange={(v) => !v && setWaTarget(null)}
        customer={waTarget?.customer ?? null}
        debtId={waTarget?.debtId}
        type={waTarget?.type}
      />
    </div>
  );
}
