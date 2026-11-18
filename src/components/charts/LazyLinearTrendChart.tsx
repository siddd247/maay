import { lazy, Suspense } from 'react';
import type LinearTrendChartComponent from './LinearTrendChart';

const LinearTrendChart = lazy(() => import('./LinearTrendChart'));

type LinearTrendChartProps = React.ComponentProps<typeof LinearTrendChartComponent>;

export default function LazyLinearTrendChart(props: LinearTrendChartProps) {
  return (
    <Suspense
      fallback={
        <div
          style={{
            height: props.height ?? 82,
            width: '100%',
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: 8,
          }}
        />
      }
    >
      <LinearTrendChart {...props} />
    </Suspense>
  );
}
