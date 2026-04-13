import { Sparkles } from "lucide-react";

interface SuggestionChipsProps {
  suggestions: string[];
  onSelect: (text: string) => void;
}

export function SuggestionChips({ suggestions, onSelect }: SuggestionChipsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg mx-auto">
      {suggestions.map((s) => (
        <button
          key={s}
          onClick={() => onSelect(s)}
          className="text-left px-4 py-3 rounded-xl border border-border bg-card hover:bg-secondary hover:border-primary/30 transition-all text-sm text-foreground group"
        >
          <span className="text-muted-foreground group-hover:text-primary transition-colors">→</span>{" "}
          {s}
        </button>
      ))}
    </div>
  );
}
