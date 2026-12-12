"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

export type AdminSelectOption<T extends string = string> = {
  value: T;
  label: string;
};

type Props<T extends string> = {
  value: T;
  options: readonly AdminSelectOption<T>[];
  onChange: (value: T) => void;
  label?: string;
  className?: string;
  disabled?: boolean;
};

export function AdminSelect<T extends string>({
  value,
  options,
  onChange,
  label,
  className = "",
  disabled = false,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dropUp, setDropUp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const openRef = useRef(false);
  const activeRef = useRef(0);
  const buttonId = useId();
  const labelId = useId();
  const listId = useId();

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options.find((option) => option.value === value);

  const openAt = (index: number) => {
    const next = options.length === 0 ? 0 : Math.min(Math.max(index, 0), options.length - 1);
    activeRef.current = next;
    openRef.current = true;
    setActiveIndex(next);
    setOpen(true);
  };

  const close = () => {
    openRef.current = false;
    setOpen(false);
  };

  const commit = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    openRef.current = false;
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        openRef.current = false;
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setDropUp(spaceBelow < 240 && spaceAbove > spaceBelow);
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const onButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || options.length === 0) return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!openRef.current) openAt(selectedIndex);
        else {
          const next = Math.min(options.length - 1, activeRef.current + 1);
          activeRef.current = next;
          setActiveIndex(next);
        }
        break;
      case "ArrowUp":
        event.preventDefault();
        if (!openRef.current) openAt(selectedIndex);
        else {
          const next = Math.max(0, activeRef.current - 1);
          activeRef.current = next;
          setActiveIndex(next);
        }
        break;
      case "Home":
        if (!openRef.current) return;
        event.preventDefault();
        activeRef.current = 0;
        setActiveIndex(0);
        break;
      case "End":
        if (!openRef.current) return;
        event.preventDefault();
        activeRef.current = options.length - 1;
        setActiveIndex(options.length - 1);
        break;
      case "Enter":
      case " ":
        if (!openRef.current) return;
        event.preventDefault();
        commit(activeRef.current);
        break;
      case "Escape":
        if (!openRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        close();
        break;
      case "Tab":
        if (openRef.current) close();
        break;
      default:
        break;
    }
  };

  const onButtonClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    // Enter/Space also synthesize a click. Selection is handled in keydown.
    if (event.detail === 0) {
      if (!open) openAt(selectedIndex);
      return;
    }
    if (open) close();
    else openAt(selectedIndex);
  };

  return (
    <div ref={rootRef} className={className}>
      {label ? (
        <label
          htmlFor={buttonId}
          id={labelId}
          className="mb-1 block cursor-pointer text-[12px] font-semibold text-muted"
        >
          {label}
        </label>
      ) : null}
      <div className={`relative ${open ? "z-50" : ""}`}>
        <button
          ref={buttonRef}
          id={buttonId}
          type="button"
          disabled={disabled}
          role="combobox"
          aria-haspopup="listbox"
          aria-autocomplete="none"
          aria-expanded={open}
          aria-controls={listId}
          aria-labelledby={label ? labelId : undefined}
          aria-activedescendant={open ? `${listId}-opt-${activeIndex}` : undefined}
          onClick={onButtonClick}
          onKeyDown={onButtonKeyDown}
          className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border bg-surface px-3 py-2.5 text-left text-sm font-medium text-foreground transition-colors outline-none hover:bg-accent-soft focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 ${
            open ? "border-primary" : "border-border dark:border-zinc-700"
          }`}
        >
          <span className="truncate">{selected?.label ?? value}</span>
          <svg
            viewBox="0 0 20 20"
            className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M5 7.5 10 12.5 15 7.5" />
          </svg>
        </button>

        {open && options.length > 0 ? (
          <div
            className={`absolute right-0 left-0 z-50 overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-[0_16px_40px_rgba(15,23,42,0.16)] dark:border-zinc-700 dark:bg-zinc-900 dark:shadow-[0_16px_40px_rgba(0,0,0,0.55)] ${
              dropUp ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]"
            }`}
          >
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-labelledby={label ? labelId : undefined}
              className="m-0 max-h-[min(18rem,calc(100dvh-8rem))] list-none overflow-y-auto overscroll-contain"
            >
              {options.map((option, index) => {
                const isSelected = option.value === value;
                const isActive = index === activeIndex;
                return (
                  <li
                    key={option.value}
                    id={`${listId}-opt-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => commit(index)}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                      isSelected
                        ? "bg-primary-soft font-semibold text-primary-dark"
                        : isActive
                          ? "bg-accent-soft font-medium text-foreground dark:bg-zinc-800"
                          : "font-medium text-foreground hover:bg-accent-soft dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {isSelected ? (
                      <svg
                        viewBox="0 0 20 20"
                        className="h-4 w-4 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                      >
                        <path d="M5 10.5 8.2 13.5 15 6.5" />
                      </svg>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
