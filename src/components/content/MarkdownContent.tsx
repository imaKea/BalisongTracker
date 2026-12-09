import React from "react";

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function MarkdownContent({ content }: { content: string }) {
  const blocks = content.split(/\n\n+/);

  return (
    <div className="space-y-4 text-sm sm:text-base leading-relaxed text-muted-foreground">
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith("### ")) {
          return (
            <h3
              key={idx}
              className="pt-3 text-lg font-semibold text-foreground"
            >
              {trimmed.slice(4)}
            </h3>
          );
        }

        if (trimmed.startsWith("## ")) {
          return (
            <h2
              key={idx}
              className="pt-2 text-xl font-bold text-foreground border-b border-border pb-2"
            >
              {trimmed.slice(3)}
            </h2>
          );
        }

        const lines = trimmed.split("\n");
        const isBulletList = lines.every((l) => l.trim().startsWith("- "));
        if (isBulletList) {
          return (
            <ul key={idx} className="list-disc pl-6 space-y-1.5">
              {lines.map((line, i) => (
                <li key={i}>{renderInlineBold(line.trim().slice(2))}</li>
              ))}
            </ul>
          );
        }

        const isOrderedList = lines.every((l) => /^\d+\.\s/.test(l.trim()));
        if (isOrderedList) {
          return (
            <ol key={idx} className="list-decimal pl-6 space-y-1.5">
              {lines.map((line, i) => (
                <li key={i}>
                  {renderInlineBold(line.trim().replace(/^\d+\.\s/, ""))}
                </li>
              ))}
            </ol>
          );
        }

        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}
