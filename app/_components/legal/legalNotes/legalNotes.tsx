interface LegalNotesProps {
  title: string;
  paragraphs: string[];
  items?: string[];
}

export default function LegalNotes({
  title,
  paragraphs,
  items,
}: LegalNotesProps) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="m-0 font-display text-[1.7rem] font-medium leading-tight text-olive-deep">
        {title}
      </h2>
      {paragraphs.map((paragraph, index) => (
        <p
          key={index}
          className="m-0 text-[1.02rem] font-light leading-relaxed text-text"
        >
          {paragraph}
        </p>
      ))}
      {items && items.length > 0 && (
        <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[1.02rem] font-light leading-relaxed text-text">
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
