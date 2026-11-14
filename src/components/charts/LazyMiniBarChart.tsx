import { lazy, Suspense } from 'react';
import type MiniBarChartComponent from './MiniBarChart';

const MiniBarChart = lazy(() => import('./MiniBarChart'));

type MiniBarChartProps = React.ComponentProps<typeof MiniBarChartComponent>;

export default function LazyMiniBarChart(props: MiniBarChartProps) {
  return (
    <Suspense
      fallback={
        <div
          style={{
            height: props.height ?? 95,
            width: '100%',
            background: 'rgba(235, 230, 221, 0.3)',
            borderRadius: 8,
          }}
        />
      }
    >
      <MiniBarChart {...props} />
    </Suspense>
  );
}

