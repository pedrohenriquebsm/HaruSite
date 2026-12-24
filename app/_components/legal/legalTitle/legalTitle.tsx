interface LegalTitleProps {
  title: string;
  subtitle?: string;
}

export default function LegalTitle({
  title,
  subtitle = "LEGAL",
}: LegalTitleProps) {
  return (
    <>
      <h3 className="m-0 mb-3 text-sm font-light uppercase tracking-[0.22em] text-olive">
        {subtitle}
      </h3>
      <h1 className="m-0 font-display text-[clamp(2.8rem,8vw,4.5rem)] font-medium leading-[1.05] tracking-[-0.015em] text-olive-deep">
        {title}
      </h1>
    </>
  );
}
