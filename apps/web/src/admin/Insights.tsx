import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, RequestError, send } from '../commerce/api';
import { formatPrice, type LocalText } from '../content/catalogue';
import { languageOf } from '../i18n';
import { Panel, valueOf } from './Fields';

interface SalesPeriod { start: string; revenue: number; paidOrders: number }
interface Report {
  _id: string;
  period: string;
  metrics: {
    totals: { revenue: number; paidOrders: number };
    rows: { period: string; revenue: number; paidOrders: number }[];
    comparison?: { current: SalesPeriod; previous: SalesPeriod };
    topProducts?: { _id: string; name: LocalText; units: number }[];
  };
  summary: string;
  insights: string[];
  source: string;
  createdAt: string;
  scheduleKey?: string;
}
interface Draft { _id: string; type: string; content: string; source: string; status: string; language: 'en' | 'si' }
interface Counts { _id: string; count: number }
interface Feedback { count: number; sentiments: Counts[]; topics: Counts[]; praise: Counts[]; complaints: Counts[] }
interface Usage { _id: string; requests: number; success: number; inputTokens: number; outputTokens: number; durationMs: number }
interface StockUsage { slug: string; name: LocalText; used: number; unit: string; onHand: number; demand: { orders: number; days: number; nextWeekUnits: number | null } }

function SalesComparison({ comparison }: { comparison: NonNullable<Report['metrics']['comparison']> }) {
  const { t, i18n } = useTranslation();
  const language = languageOf(i18n.resolvedLanguage);
  const locale = language === 'si' ? 'si-LK' : 'en-LK';
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Colombo' });
  const change = new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' });
  const { current, previous } = comparison;
  const revenueChange = current.revenue - previous.revenue;
  return <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
      <caption className="py-2 text-left font-extrabold">{t('ai.salesComparison')}</caption>
      <thead><tr>
        <th scope="col" className="py-1 pr-2">{t('ai.periodStarting')}</th>
        <th scope="col" className="py-1 pr-2">{t('admin.revenue')}</th>
        <th scope="col" className="py-1">{t('ai.paidOrders')}</th>
      </tr></thead>
      <tbody>
        {[previous, current].map(period => <tr key={period.start} className="border-t border-line">
          <th scope="row" className="py-1 pr-2">{date.format(new Date(period.start))}</th>
          <td className="py-1 pr-2">{formatPrice(period.revenue, language)}</td><td>{period.paidOrders}</td>
        </tr>)}
        <tr className="border-t border-line font-bold">
          <th scope="row" className="py-1 pr-2">{t('ai.salesChange')}</th>
          <td className="py-1 pr-2">{revenueChange > 0 ? '+' : ''}{formatPrice(revenueChange, language)}</td>
          <td>{change.format(current.paidOrders - previous.paidOrders)}</td>
        </tr>
      </tbody>
    </table>
  </div>;
}

export function InsightsAdmin() {
  const { t, i18n } = useTranslation();
  const language = languageOf(i18n.resolvedLanguage);
  const cache = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const [period, setPeriod] = useState('day');
  const reports = useQuery({ queryKey: ['admin', 'ai', 'reports'], queryFn: () => api<{ items: Report[] }>('/admin/ai/reports') });
  const drafts = useQuery({ queryKey: ['admin', 'ai', 'drafts'], queryFn: () => api<{ items: Draft[] }>('/admin/ai/drafts') });
  const feedback = useQuery({ queryKey: ['admin', 'ai', 'feedback'], queryFn: () => api<Feedback>('/admin/ai/feedback') });
  const stock = useQuery({ queryKey: ['admin', 'ai', 'inventory'], queryFn: () => api<{ items: StockUsage[] }>('/admin/ai/inventory') });
  const usage = useQuery({ queryKey: ['admin', 'ai', 'usage'], queryFn: () => api<{ enabled: boolean; items: Usage[] }>('/admin/ai/usage'), refetchInterval: 30000 });
  const [reportChoice, setReportChoice] = useState('');
  const report = reports.data?.items.find(item => item._id === reportChoice) ?? reports.data?.items[0];

  async function change(work: () => Promise<void>, area: string) {
    setPending(true);
    setError(undefined);
    try {
      await work();
      await cache.invalidateQueries({ queryKey: ['admin', 'ai', area] });
      void cache.invalidateQueries({ queryKey: ['admin', 'ai', 'usage'] });
    } catch (error) { setError(error); }
    finally { setPending(false); }
  }

  function newDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void change(async () => {
      await send('/admin/ai/drafts', { type: valueOf(form, 'type'), tone: valueOf(form, 'tone'), brief: valueOf(form, 'brief'), language });
    }, 'drafts');
  }

  return <div className="grid gap-4">
    <RequestError error={error} />
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Panel title={t('ai.businessReport')}>
        <div className="mb-4 flex flex-wrap gap-3">
          <label className="grid gap-1 text-sm font-bold">{t('admin.period')}<select className="field min-w-35" value={period} onChange={event => setPeriod(event.target.value)}>
            {['day', 'week', 'month'].map(value => <option key={value} value={value}>{t(`admin.${value}`)}</option>)}
          </select></label>
          <button className="button button-primary self-end" type="button" disabled={pending} onClick={() => void change(async () => {
            const response = await send<{ report: Report }>('/admin/ai/reports', { period, language });
            setReportChoice(response.report._id);
          }, 'reports')}>{t(pending ? 'common.loading' : 'ai.generateReport')}</button>
        </div>
        <RequestError error={reports.error} />
        {report && <div className="grid gap-3">
          <label className="grid gap-1 text-sm font-bold">{t('ai.savedReport')}<select className="field" value={report._id} onChange={event => setReportChoice(event.target.value)}>
            {reports.data?.items.map(item => <option key={item._id} value={item._id}>{t(`admin.${item.period}`)} · {item.scheduleKey ? item.scheduleKey.split(':')[1] : new Date(item.createdAt).toLocaleString(language)}</option>)}
          </select></label>
          <dl className="grid gap-2 rounded-xl bg-moss p-3 text-sm">
            <div className="flex justify-between"><dt>{t('admin.revenue')}</dt><dd className="font-bold">{formatPrice(report.metrics.totals.revenue, language)}</dd></div>
            <div className="flex justify-between"><dt>{t('ai.paidOrders')}</dt><dd className="font-bold">{report.metrics.totals.paidOrders}</dd></div>
          </dl>
          {report.metrics.comparison && <SalesComparison comparison={report.metrics.comparison} />}
          {report.metrics.topProducts && <div>
            <h3 className="font-bold">{t('ai.topSellingProducts')}</h3>
            {report.metrics.topProducts.length === 0 && <p className="text-sm text-muted">{t('admin.empty')}</p>}
            <ul className="grid gap-1">{report.metrics.topProducts.map(item =>
              <li key={item._id} className="flex justify-between gap-3 text-sm"><span>{item.name[language]}</span><strong>{t('ai.unitsSold', { count: item.units })}</strong></li>)}</ul>
          </div>}
          <p className="text-xs font-bold text-muted">{t(report.scheduleKey ? 'ai.scheduled' : 'ai.manual')} · {t(`ai.source.${report.source}`)}</p>
          <p>{report.summary}</p>
          <ul className="grid gap-1 pl-5">{report.insights.map(item => <li key={item} className="list-disc">{item}</li>)}</ul>
        </div>}
      </Panel>

      <Panel title={t('ai.feedback')}>
        <RequestError error={feedback.error} />
        {feedback.data && <div className="grid gap-3">
          <p className="font-extrabold">{t('ai.reviewCount', { count: feedback.data.count })}</p>
          <ul className="flex flex-wrap gap-2">{feedback.data.sentiments.map(item => <li key={item._id} className="rounded-lg bg-moss p-2 text-sm font-bold">{t(`ai.sentiment.${item._id}`)} · {item.count}</li>)}</ul>
          {(['complaints', 'praise', 'topics'] as const).map(kind => <div key={kind}>
            <h3 className="font-bold">{t(`ai.${kind}`)}</h3>
            {!feedback.data[kind]?.length && <p className="text-sm text-muted">{t('admin.empty')}</p>}
            <ul className="grid gap-1">{feedback.data[kind]?.map(item => <li key={item._id} className="flex justify-between gap-2 border-b border-line py-1"><span>{item._id}</span><strong>{item.count}</strong></li>)}</ul>
          </div>)}
        </div>}
      </Panel>

      <Panel title={t('ai.stockUse')}>
        <RequestError error={stock.error} />
        {stock.data?.items.length === 0 && <p>{t('admin.empty')}</p>}
        <ul className="grid gap-2">{stock.data?.items.map(item => <li key={item.slug} className="rounded-lg border border-line p-2">
          <strong>{item.name[language]}</strong><p className="text-sm text-muted">{t('ai.stockUsageLine', { used: item.used, onHand: item.onHand, unit: item.unit })}</p>
          <p className="mt-1 text-sm">{item.demand.nextWeekUnits === null ? t('ai.demandUnavailable', { orders: item.demand.orders, days: item.demand.days }) : t('ai.demandEstimate', { units: item.demand.nextWeekUnits, unit: item.unit })}</p>
        </li>)}</ul>
      </Panel>

      <Panel title={t('ai.usageTitle')}>
        <RequestError error={usage.error} />
        {usage.isPending && <p role="status">{t('common.loading')}</p>}
        {usage.data && <p className="mb-3 text-sm text-muted">{t(usage.data.enabled ? 'ai.usageEnabled' : 'ai.usageDisabled')}</p>}
        {usage.data?.items.length === 0 && <p>{t('admin.empty')}</p>}
        <ul className="grid gap-2">{usage.data?.items.map(item => <li key={item._id} className="rounded-lg border border-line p-2">
          <strong>{t('ai.feature.' + item._id, { defaultValue: item._id })}</strong>
          <p className="text-sm text-muted">{t('ai.usageRequests', { success: item.success, requests: item.requests, duration: Math.round(item.durationMs) })}</p>
          <p className="text-sm text-muted">{t('ai.usageTokens', { input: item.inputTokens, output: item.outputTokens })}</p>
        </li>)}</ul>
      </Panel>

      <Panel title={t('ai.marketing')}>
        <form className="grid gap-3" onSubmit={newDraft}>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-bold">{t('ai.draftType')}<select className="field" name="type">
              {['social', 'description', 'promotion', 'seasonal'].map(type => <option key={type} value={type}>{t(`ai.type.${type}`)}</option>)}
            </select></label>
            <label className="grid gap-1 text-sm font-bold">{t('ai.tone')}<select className="field" name="tone">
              {['friendly', 'premium', 'playful'].map(tone => <option key={tone} value={tone}>{t(`ai.toneOptions.${tone}`)}</option>)}
            </select></label>
          </div>
          <label className="grid gap-1 text-sm font-bold">{t('ai.brief')}<textarea name="brief" maxLength={500} className="field" /></label>
          <button className="button button-primary w-fit" type="submit" disabled={pending}>{t('ai.generateDraft')}</button>
        </form>
        <RequestError error={drafts.error} />
        <ul className="mt-4 grid gap-3">{drafts.data?.items.map(draft => <li key={draft._id} className="rounded-xl border border-line p-3">
          <p className="text-sm font-bold">{t(`ai.draftStatus.${draft.status}`)} · {t(`ai.source.${draft.source}`)}</p>
          <p lang={draft.language} className="my-2 whitespace-pre-line">{draft.content}</p>
          {draft.status === 'draft' && <button type="button" className="button button-outline" disabled={pending} onClick={() => void change(async () => {
            await send(`/admin/ai/drafts/${draft._id}/approve`, undefined, 'PATCH');
          }, 'drafts')}>{t('ai.approveDraft')}</button>}
        </li>)}</ul>
      </Panel>
    </div>
  </div>;
}
