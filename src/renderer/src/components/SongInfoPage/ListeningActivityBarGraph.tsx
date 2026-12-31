import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import ListeningActivityBar from './ListeningActivityBar';

type Props = {
  listeningData: SongListeningData | undefined;
  className?: string;
};

type Period = 'week' | 'month' | 'year';

function getListeningBuckets(
  events: SongListeningData['playEvents'],
  period: Period,
  now: Date,
  locale: string
) {
  const formatter = new Intl.DateTimeFormat(
    locale,
    period === 'year' ? { month: 'short' } : { day: 'numeric', month: 'short' }
  );
  const starts: Date[] = [];
  if (period === 'month') {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    starts.push(first);
    // Weeks start on Monday. The first and last can be partial weeks.
    let day = 1 + ((8 - first.getDay()) % 7 || 7);
    while (day <= new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()) {
      starts.push(new Date(now.getFullYear(), now.getMonth(), day));
      day += 7;
    }
  } else {
    const count = period === 'week' ? 7 : 12;
    for (let index = 0; index < count; index++) {
      const offset = index - count + 1;
      starts.push(
        period === 'year'
          ? new Date(now.getFullYear(), now.getMonth() + offset, 1)
          : new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
      );
    }
  }
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const buckets = starts.map((start, index) => {
    const end =
      period === 'month'
        ? (starts[index + 1] ?? monthEnd)
        : period === 'year'
          ? new Date(start.getFullYear(), start.getMonth() + 1, 1)
          : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    return {
      start: start.getTime(),
      end: end.getTime(),
      label: formatter.format(start),
      listens: 0
    };
  });
  for (const event of events) {
    const time = new Date(event.createdAt).getTime();
    const bucket = buckets.find((item) => time >= item.start && time < item.end);
    if (bucket) bucket.listens++;
  }
  return buckets;
}

const ListeningActivityBarGraph = ({ listeningData, className }: Props) => {
  const { t, i18n } = useTranslation();
  const [period, setPeriod] = useState<Period>('year');
  const buckets = useMemo(
    () => getListeningBuckets(listeningData?.playEvents ?? [], period, new Date(), i18n.language),
    [listeningData, period, i18n.language]
  );
  const max = Math.max(1, ...buckets.map((bucket) => bucket.listens));

  return (
    <div
      className={`appear-from-bottom bg-background-color-2/70 dark:bg-dark-background-color-2/70 flex h-full min-h-[18rem] w-full max-w-[60rem] flex-col rounded-md py-2 text-center ${className ?? ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3">
        <span className="font-medium">
          {t('songInfoPage.listeningActivity', { defaultValue: 'Listening activity' })}
        </span>
        <div
          className="flex gap-1"
          role="group"
          aria-label={t('songInfoPage.listeningActivity', { defaultValue: 'Listening activity' })}
        >
          {(['week', 'month', 'year'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              className={`rounded-md px-3 py-1 text-sm ${period === value ? 'bg-background-color-3 text-font-color-black' : 'hover:bg-background-color-2 dark:hover:bg-dark-background-color-2'}`}
              onClick={() => setPeriod(value)}
            >
              {t(`songInfoPage.activityPeriod_${value}`, {
                defaultValue:
                  value === 'week' ? '7 days' : value === 'month' ? 'Weeks in month' : '12 months'
              })}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-x-auto px-2 pt-3">
        <div
          className="grid h-full min-h-48 items-center"
          style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(30px, 1fr))` }}
        >
          {buckets.map((bucket, index) => (
            <ListeningActivityBar
              key={bucket.start}
              index={index}
              monthName={bucket.label}
              noOfListens={bucket.listens}
              maxNoOfListens={max}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ListeningActivityBarGraph;
