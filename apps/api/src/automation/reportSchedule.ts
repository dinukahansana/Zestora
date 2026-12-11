import { createHash, timingSafeEqual } from 'node:crypto';
import { currentShop } from '../admin/settings.ts';
import { closedReportWindow, reportPeriods } from '../admin/reportPeriods.ts';
import { createReport } from '../ai/business.ts';
import { AiRun, BusinessReport } from '../ai/models.ts';
import type { AiProvider } from '../ai/provider.ts';
import { isDuplicateKey } from '../http.ts';

export function closedReportWindows(now = new Date()) {
  return reportPeriods.map(period => closedReportWindow(period, now));
}

export function authorizedSchedule(supplied: string, key: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(supplied), digest(key));
}

export async function saveScheduledReports(provider: AiProvider, now = new Date()) {
  const shop = await currentShop();
  const saved: string[] = [];
  for (const { period, start, end, key } of closedReportWindows(now)) {
    if (await BusinessReport.exists({ scheduleKey: key })) continue;
    const requestId = 'scheduled-report:' + key;
    let claim;
    try {
      claim = await AiRun.create({ requestId, state: 'running', expiresAt: new Date(Date.now() + 120000) });
    } catch (error) {
      if (isDuplicateKey(error)) continue;
      throw error;
    }
    try {
      if (await BusinessReport.exists({ scheduleKey: key })) continue;
      await createReport(period, shop.presentation.defaultLanguage, { complete: provider.generate }, { key, start, end });
      saved.push(key);
    } finally {
      await AiRun.deleteOne({ _id: claim._id });
    }
  }
  return { saved };
}
