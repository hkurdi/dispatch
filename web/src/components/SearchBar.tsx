import { useState } from "react";

type SearchBarProps = {
  disabled: boolean;
  initialValue?: string;
  autoFocus?: boolean;
  onSubmit: (query: string) => void;
};

export function SearchBar(props: SearchBarProps): JSX.Element {
  const [value, setValue] = useState(props.initialValue ?? "");

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length === 0 || props.disabled) return;
    props.onSubmit(trimmed);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-2"
    >
      <div className="flex-1 border-b border-muted focus-within:border-accent transition-colors">
        <input
          type="text"
          value={value}
          autoFocus={props.autoFocus}
          disabled={props.disabled}
          onChange={(e) => setValue(e.target.value)}
          placeholder="What do you want to know?"
          className="w-full bg-transparent py-3 text-base sm:text-lg outline-none placeholder:text-muted caret-accent disabled:opacity-50"
          spellCheck={false}
          autoComplete="off"
        />
      </div>
      <button
        type="submit"
        disabled={props.disabled || value.trim().length === 0}
        className="w-full sm:w-auto py-3 sm:py-0 sm:px-4 text-sm uppercase tracking-wider border border-muted hover:border-accent hover:text-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        dispatch
      </button>
    </form>
  );
}
