import styles from './PageSkeletonFallback.module.css';

interface PageSkeletonFallbackProps {
  title?: string;
  hasHero?: boolean;
}

export default function PageSkeletonFallback({
  title,
  hasHero = false,
}: PageSkeletonFallbackProps) {
  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.headerSkeleton}>
        {title ? (
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--color-charcoal)' }}>
            {title}
          </h1>
        ) : (
          <div className={`${styles.titleSkeleton} ${styles.shimmer}`} />
        )}
        <div className={styles.actionsSkeleton}>
          <div className={`${styles.btnSkeleton} ${styles.shimmer}`} />
        </div>
      </div>

      {/* Optional Hero Card Skeleton */}
      {hasHero && (
        <div className={styles.heroCardSkeleton}>
          <div className={styles.heroBarSkeleton} />
          <div className={styles.heroSubSkeleton} />
        </div>
      )}

      {/* StatRow */}
      <div className={styles.statRowSkeleton}>
        <div className={styles.statCardSkeleton}>
          <div className={`${styles.statLabelSkeleton} ${styles.shimmer}`} />
          <div className={`${styles.statValSkeleton} ${styles.shimmer}`} />
        </div>
        <div className={styles.statCardSkeleton}>
          <div className={`${styles.statLabelSkeleton} ${styles.shimmer}`} />
          <div className={`${styles.statValSkeleton} ${styles.shimmer}`} />
        </div>
        <div className={styles.statCardSkeleton}>
          <div className={`${styles.statLabelSkeleton} ${styles.shimmer}`} />
          <div className={`${styles.statValSkeleton} ${styles.shimmer}`} />
        </div>
        <div className={styles.statCardSkeleton}>
          <div className={`${styles.statLabelSkeleton} ${styles.shimmer}`} />
          <div className={`${styles.statValSkeleton} ${styles.shimmer}`} />
        </div>
      </div>

      {/* Content Grid */}
      <div className={styles.gridSkeleton}>
        <div className={styles.mainCardSkeleton}>
          <div style={{ width: 140, height: 16 }} className={styles.shimmer} />
          <div style={{ width: '100%', height: 160 }} className={styles.shimmer} />
        </div>
        <div className={styles.asideCardSkeleton}>
          <div style={{ width: 120, height: 16 }} className={styles.shimmer} />
          <div style={{ width: '100%', height: 100 }} className={styles.shimmer} />
        </div>
      </div>
    </div>
  );
}
