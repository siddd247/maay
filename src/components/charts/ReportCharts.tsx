import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { formatPaise } from '../../logic/money';

echarts.use([BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const FONT_UI =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", system-ui, sans-serif';

/* ── 1. Weekly Finance Chart (Income vs Expense) ── */
interface WeeklyFinanceData {
  weekLabel: string;
  incomePaise: number;
  expensePaise: number;
}

export function WeeklyFinanceChart({
  data,
  height = 180,
}: {
  data: WeeklyFinanceData[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current || data.length === 0) return;
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(containerRef.current, undefined, { renderer: 'canvas' });
    }
    const chart = chartInstance.current;

    const labels = data.map((d) => d.weekLabel);
    const incomeVals = data.map((d) => Math.round(d.incomePaise / 100));
    const expenseVals = data.map((d) => Math.round(d.expensePaise / 100));

    chart.setOption({
      textStyle: { fontFamily: FONT_UI },
      grid: { left: 40, right: 12, top: 24, bottom: 24 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#2A2724',
        borderColor: '#2A2724',
        borderRadius: 8,
        padding: [6, 10],
        textStyle: { color: '#F4F1EC', fontSize: 11, fontFamily: FONT_UI },
        formatter: (params: unknown) => {
          const arr = params as { seriesName: string; value: number }[];
          if (!arr || !arr.length) return '';
          return arr
            .map((p) => `${p.seriesName}: ₹${p.value.toLocaleString('en-IN')}`)
            .join('<br/>');
        },
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: 'rgba(42,39,36,0.15)' } },
        axisLabel: { color: '#8C827A', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(42,39,36,0.06)' } },
        axisLabel: {
          color: '#8C827A',
          fontSize: 9,
          formatter: (v: number) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`,
        },
      },
      series: [
        {
          name: 'Income',
          type: 'bar',
          data: incomeVals,
          barWidth: 10,
          itemStyle: { color: '#2A2724', borderRadius: [3, 3, 0, 0] },
        },
        {
          name: 'Expense',
          type: 'bar',
          data: expenseVals,
          barWidth: 10,
          itemStyle: { color: '#E9E3D8', borderRadius: [3, 3, 0, 0] },
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [data]);

  return <div ref={containerRef} style={{ width: '100%', height }} />;
}

/* ── 2. Net Worth Trend Line Chart ── */
interface NetWorthTrendData {
  date: string;
  netWorth: number; // paise
}

export function NetWorthLineChart({
  data,
  height = 180,
}: {
  data: NetWorthTrendData[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current || data.length === 0) return;
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(containerRef.current, undefined, { renderer: 'canvas' });
    }
    const chart = chartInstance.current;

    const dates = data.map((d) => d.date.slice(8)); // day of month e.g. "05"
    const values = data.map((d) => Math.round(d.netWorth / 100));

    chart.setOption({
      textStyle: { fontFamily: FONT_UI },
      grid: { left: 45, right: 15, top: 18, bottom: 24 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#2A2724',
        borderColor: '#2A2724',
        borderRadius: 8,
        padding: [6, 10],
        textStyle: { color: '#F4F1EC', fontSize: 11, fontFamily: FONT_UI },
        formatter: (params: unknown) => {
          const arr = params as { dataIndex: number }[];
          if (!arr || !arr.length) return '';
          const idx = arr[0].dataIndex;
          const item = data[idx];
          return `${item.date}: ${formatPaise(item.netWorth).formatted}`;
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: 'rgba(42,39,36,0.15)' } },
        axisLabel: { color: '#8C827A', fontSize: 9 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(42,39,36,0.06)' } },
        axisLabel: {
          color: '#8C827A',
          fontSize: 9,
          formatter: (v: number) => `₹${v >= 100000 ? `${(v / 100000).toFixed(1)}L` : `${Math.round(v / 1000)}k`}`,
        },
      },
      series: [
        {
          name: 'Net Worth',
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: values,
          lineStyle: { color: '#2A2724', width: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(42, 39, 36, 0.18)' },
              { offset: 1, color: 'rgba(42, 39, 36, 0.01)' },
            ]),
          },
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [data]);

  if (data.length === 0) {
    return (
      <div
        style={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 12,
          color: 'var(--color-text-muted)',
        }}
      >
        No net worth snapshots recorded this month
      </div>
    );
  }

  return <div ref={containerRef} style={{ width: '100%', height }} />;
}

/* ── 3. Daily Task Completion Trend Chart ── */
interface TaskTrendData {
  dateStr: string;
  completionRate: number; // 0 to 100
  isVacation: boolean;
}

export function TaskTrendChart({
  data,
  height = 180,
}: {
  data: TaskTrendData[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current || data.length === 0) return;
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(containerRef.current, undefined, { renderer: 'canvas' });
    }
    const chart = chartInstance.current;

    const labels = data.map((d) => d.dateStr.slice(8));
    const rates = data.map((d) => d.completionRate);

    chart.setOption({
      textStyle: { fontFamily: FONT_UI },
      grid: { left: 32, right: 12, top: 18, bottom: 24 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#2A2724',
        borderColor: '#2A2724',
        borderRadius: 8,
        padding: [6, 10],
        textStyle: { color: '#F4F1EC', fontSize: 11, fontFamily: FONT_UI },
        formatter: (params: unknown) => {
          const arr = params as { dataIndex: number }[];
          if (!arr || !arr.length) return '';
          const idx = arr[0].dataIndex;
          const item = data[idx];
          return `${item.dateStr}: ${item.completionRate}%${item.isVacation ? ' (Vacation paused)' : ''}`;
        },
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: 'rgba(42,39,36,0.15)' } },
        axisLabel: { color: '#8C827A', fontSize: 9 },
      },
      yAxis: {
        type: 'value',
        max: 100,
        splitLine: { lineStyle: { color: 'rgba(42,39,36,0.06)' } },
        axisLabel: { color: '#8C827A', fontSize: 9, formatter: '{value}%' },
      },
      series: [
        {
          name: 'Task Completion',
          type: 'bar',
          data: rates,
          barWidth: 6,
          itemStyle: {
            color: (params: { dataIndex: number }) => {
              const item = data[params.dataIndex];
              if (item.isVacation) return '#d97706'; // amber for vacation
              return item.completionRate >= 80 ? '#2A2724' : '#E9E3D8';
            },
            borderRadius: [2, 2, 0, 0],
          },
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [data]);

  return <div ref={containerRef} style={{ width: '100%', height }} />;
}

/* ── 4. Sleep Weekly Duration & Consistency Chart ── */
interface SleepWeeklyData {
  weekLabel: string;
  avgDurationHours: number;
  consistencyScore: number | null;
}

export function SleepWeeklyChart({
  data,
  height = 180,
}: {
  data: SleepWeeklyData[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current || data.length === 0) return;
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(containerRef.current, undefined, { renderer: 'canvas' });
    }
    const chart = chartInstance.current;

    const labels = data.map((d) => d.weekLabel);
    const durations = data.map((d) => d.avgDurationHours);

    chart.setOption({
      textStyle: { fontFamily: FONT_UI },
      grid: { left: 32, right: 12, top: 18, bottom: 24 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#2A2724',
        borderColor: '#2A2724',
        borderRadius: 8,
        padding: [6, 10],
        textStyle: { color: '#F4F1EC', fontSize: 11, fontFamily: FONT_UI },
        formatter: (params: unknown) => {
          const arr = params as { dataIndex: number }[];
          if (!arr || !arr.length) return '';
          const idx = arr[0].dataIndex;
          const item = data[idx];
          return `${item.weekLabel}: ${item.avgDurationHours}h avg${item.consistencyScore !== null ? ` · ${item.consistencyScore}% consistency` : ''}`;
        },
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: 'rgba(42,39,36,0.15)' } },
        axisLabel: { color: '#8C827A', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(42,39,36,0.06)' } },
        axisLabel: { color: '#8C827A', fontSize: 9, formatter: '{value}h' },
      },
      series: [
        {
          name: 'Average Sleep',
          type: 'bar',
          data: durations,
          barWidth: 16,
          itemStyle: { color: '#2A2724', borderRadius: [3, 3, 0, 0] },
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [data]);

  return <div ref={containerRef} style={{ width: '100%', height }} />;
}
