import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  MarkAreaComponent,
  MarkLineComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
  BarChart,
  GridComponent,
  TooltipComponent,
  MarkAreaComponent,
  MarkLineComponent,
  CanvasRenderer,
]);

export interface SleepDurationDataPoint {
  dateStr: string;
  label: string; // e.g. "Mon 10" or "10"
  nightHours: number;
  napHours: number;
  totalHours: number;
  cycles: number;
}

interface SleepDurationChartProps {
  data: SleepDurationDataPoint[];
  height?: number;
}

export default function SleepDurationChart({
  data,
  height = 180,
}: SleepDurationChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current || data.length === 0) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(containerRef.current, undefined, {
        renderer: 'canvas',
      });
    }

    const chart = chartInstance.current;
    const fontUi =
      typeof window !== 'undefined'
        ? getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() ||
          '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", system-ui, sans-serif'
        : '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", system-ui, sans-serif';

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const xLabels = data.map((d) => d.label);
    const nightSeries = data.map((d) => d.nightHours);
    const napSeries = data.map((d) => d.napHours);

    const options: echarts.EChartsCoreOption = {
      textStyle: { fontFamily: fontUi },
      animation: !prefersReducedMotion,
      animationDuration: 250,
      grid: {
        left: 28,
        right: 12,
        top: 20,
        bottom: 24,
        containLabel: false,
      },
      tooltip: {
        show: true,
        trigger: 'axis',
        backgroundColor: '#2A2724',
        borderColor: '#2A2724',
        borderRadius: 8,
        padding: [8, 12],
        textStyle: {
          color: '#F4F1EC',
          fontSize: 12,
          fontFamily: fontUi,
          fontWeight: 500,
        },
        formatter: (params: unknown) => {
          const p = Array.isArray(params) ? params[0] : params;
          if (!p || typeof p !== 'object' || !('dataIndex' in p)) return '';
          const idx = (p as { dataIndex: number }).dataIndex;
          const item = data[idx];
          if (!item) return '';

          return `
            <div style="font-size:10px; opacity:0.75; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:4px;">
              ${item.label} (${item.dateStr})
            </div>
            <div style="font-size:14px; font-weight:600; font-feature-settings:'tnum'; margin-bottom:2px;">
              ${item.totalHours}h total · ${item.cycles} cycles
            </div>
            <div style="font-size:11px; opacity:0.8;">
              Night: ${item.nightHours}h ${item.napHours > 0 ? `· Nap: ${item.napHours}h` : ''}
            </div>
          `;
        },
      },
      xAxis: {
        type: 'category',
        data: xLabels,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#8C827A',
          fontSize: 10,
          fontFamily: fontUi,
          margin: 8,
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 12,
        splitLine: {
          lineStyle: {
            color: 'rgba(42, 39, 36, 0.05)',
          },
        },
        axisLabel: {
          color: '#8C827A',
          fontSize: 10,
          fontFamily: fontUi,
          formatter: '{value}h',
        },
      },
      series: [
        {
          name: 'Night Sleep',
          type: 'bar',
          stack: 'total',
          data: nightSeries,
          barWidth: data.length > 14 ? 8 : 16,
          itemStyle: {
            color: '#2A2724', // Charcoal
            borderRadius: [0, 0, 0, 0],
          },
          markArea: {
            silent: true,
            itemStyle: {
              color: 'rgba(42, 39, 36, 0.035)', // Shaded 7.5 - 9h target band
            },
            data: [
              [
                { yAxis: 7.5 },
                { yAxis: 9.0 },
              ],
            ],
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: {
              type: 'dashed',
              color: 'rgba(186, 50, 40, 0.55)', // Dashed 6h night core line
              width: 1.5,
            },
            label: {
              show: true,
              position: 'insideEndTop',
              formatter: '6h core',
              fontSize: 9,
              color: '#BA3228',
              fontFamily: fontUi,
            },
            data: [{ yAxis: 6.0 }],
          },
        },
        {
          name: 'Naps',
          type: 'bar',
          stack: 'total',
          data: napSeries,
          barWidth: data.length > 14 ? 8 : 16,
          itemStyle: {
            color: '#E9E3D8', // Cream
            borderRadius: [4, 4, 0, 0],
          },
        },
      ],
    };

    chart.setOption(options);

    const resizeObserver = new ResizeObserver(() => {
      chart.resize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [data]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height,
      }}
    />
  );
}
