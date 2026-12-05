export function StudyPhoto({ className }: { className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src="/findbuddy/editorial/study-1200.webp"
      srcSet="/findbuddy/editorial/study-640.webp 640w, /findbuddy/editorial/study-1200.webp 1200w"
      sizes="(max-width: 640px) 100vw, (max-width: 1200px) 48vw, 640px"
      width={1200}
      height={800}
      alt=""
      fetchPriority="high"
    />
  );
}
