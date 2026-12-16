import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import MedianSeason, { MedianRegularSeason } from '@/components/MedianSeason';
import { MEDIAN_YEARS, getMedianWhatIf, get2026MedianStandings } from '@/utils/medianScoring';

// Only seasons with data exist; anything else 404s
export const dynamicParams = false;

export function generateStaticParams() {
  return MEDIAN_YEARS.map(year => ({ year }));
}

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { year } = await params;
  return {
    title: `Frodd FFL | ${year} Median What-If`,
    description: `The ${year} Frodd FFL season replayed as if the league had used median scoring.`,
  };
}

export default async function MedianSeasonPage({ params }: Props) {
  const { year } = await params;
  if (!MEDIAN_YEARS.includes(year)) notFound();
  if (year === '2026') return <MedianRegularSeason data={get2026MedianStandings()} years={MEDIAN_YEARS} />;
  return <MedianSeason data={getMedianWhatIf(year)} years={MEDIAN_YEARS} />;
}
