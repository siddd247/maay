export interface SleepScheduleItem {
  dateStr: string;
  label: string; // e.g. "Mon" or "15"
  bedHour: number | null; // e.g. 23.5 for 11:30 PM, 25.0 for 1:00 AM
  wakeHour: number | null; // e.g. 31.0 for 7:00 AM
  bedtimeFormatted?: string;
  wakeTimeFormatted?: string;
}

interface SleepScheduleChartProps {
  data: SleepScheduleItem[];
  height?: number;
}

export default function SleepScheduleChart({
  data,
  height = 180,
}: SleepScheduleChartProps) {
  // Axis range: 20:00 (8 PM) to 36:00 (12 PM next day) = 16 hours
  const minHour = 20;
  const maxHour = 36;
  const totalHours = maxHour - minHour;

  const timeTicks = [
    { hour: 20, label: '8 PM' },
    { hour: 23, label: '11 PM' },
    { hour: 26, label: '2 AM' },
    { hour: 29, label: '5 AM' },
    { hour: 32, label: '8 AM' },
    { hour: 35, label: '11 AM' },
  ];

  if (data.length === 0) {
    return (
      <div
        style={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--color-text-muted)',
          fontSize: 12,
        }}
      >
        No schedule data available
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        userSelect: 'none',
      }}
    >
      {/* Main Grid Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          position: 'relative',
          paddingLeft: 42,
          paddingRight: 8,
        }}
      >
        {/* Left Y-axis Time Ticks */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: 38,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            pointerEvents: 'none',
          }}
        >
          {timeTicks.map((tick) => (
            <span
              key={tick.hour}
              style={{
                fontSize: 9,
                color: '#8C827A',
                fontFamily: 'var(--font-ui)',
                textAlign: 'right',
                transform: 'translateY(-50%)',
              }}
            >
              {tick.label}
            </span>
          ))}
        </div>

        {/* Horizontal Background Guide Lines */}
        <div
          style={{
            position: 'absolute',
            left: 42,
            right: 8,
            top: 0,
            bottom: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            pointerEvents: 'none',
          }}
        >
          {timeTicks.map((tick) => (
            <div
              key={tick.hour}
              style={{
                width: '100%',
                borderBottom: '1px dashed rgba(42, 39, 36, 0.05)',
              }}
            />
          ))}
        </div>

        {/* Days Columns */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: `repeat(${data.length}, 1fr)`,
            gap: data.length > 14 ? 3 : 8,
            position: 'relative',
            height: '100%',
          }}
        >
          {data.map((item) => {
            const hasSleep = item.bedHour !== null && item.wakeHour !== null;

            let topPercent = 0;
            let heightPercent = 0;

            if (hasSleep) {
              const clampedBed = Math.max(minHour, Math.min(maxHour, item.bedHour!));
              const clampedWake = Math.max(minHour, Math.min(maxHour, item.wakeHour!));
              topPercent = ((clampedBed - minHour) / totalHours) * 100;
              heightPercent = Math.max(4, ((clampedWake - clampedBed) / totalHours) * 100);
            }

            return (
              <div
                key={item.dateStr}
                style={{
                  position: 'relative',
                  height: '100%',
                  display: 'flex',
                  justifyContent: 'center',
                }}
              >
                {hasSleep && (
                  <div
                    style={{
                      position: 'absolute',
                      top: `${topPercent}%`,
                      height: `${heightPercent}%`,
                      width: '70%',
                      maxWidth: 16,
                      minWidth: 4,
                      background: 'var(--color-charcoal)',
                      borderRadius: 9999,
                      boxShadow: '0 2px 6px rgba(42, 39, 36, 0.15)',
                      transition: 'top 150ms ease, height 150ms ease',
                    }}
                    title={`${item.label} (${item.dateStr}): ${item.bedtimeFormatted} → ${item.wakeTimeFormatted}`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom X-axis Day Labels */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${data.length}, 1fr)`,
          gap: data.length > 14 ? 3 : 8,
          paddingLeft: 42,
          paddingRight: 8,
          marginTop: 6,
        }}
      >
        {data.map((item) => (
          <div
            key={item.dateStr}
            style={{
              fontSize: 9,
              color: '#8C827A',
              fontFamily: 'var(--font-ui)',
              textAlign: 'center',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
}
