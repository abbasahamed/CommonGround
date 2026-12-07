"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Edit3, Plus, X } from "lucide-react";
import { addUniqueChip } from "../src/profile/structured";

type SearchableMultiSelectProps = {
  id: string;
  label: string;
  hint?: string;
  values: string[];
  options: readonly string[];
  placeholder: string;
  disabled?: boolean;
  allowCustom?: boolean;
  formatValue?: (raw: string) => string;
  onChange: (next: string[]) => void;
  chipTone?: "default" | "accent";
  testId?: string;
};

export function SearchableMultiSelect({
  id,
  label,
  hint,
  values,
  options,
  placeholder,
  disabled = false,
  allowCustom = true,
  formatValue,
  onChange,
  chipTone = "default",
  testId,
}: SearchableMultiSelectProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [announcement, setAnnouncement] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reactId = useId();
  const listboxId = `${id}-listbox-${reactId}`;
  const hintId = `${id}-hint-${reactId}`;

  const selectedLower = new Set(
    values.map((item) => item.trim().toLowerCase()),
  );
  const trimmed = query.trim();
  const qLower = trimmed.toLowerCase();

  const scoreOption = (opt: string): number => {
    const low = opt.toLowerCase();
    if (low === qLower) return 0;
    if (low.startsWith(qLower)) return 1;
    if (low.split(/[^a-z0-9+#]+/).some((tok) => tok === qLower)) return 2;
    return 3;
  };

  const matchingOptions = options
    .filter((opt) => {
      if (selectedLower.has(opt.toLowerCase())) return false;
      if (!qLower) return true;
      return opt.toLowerCase().includes(qLower);
    })
    .sort((a, b) => (qLower ? scoreOption(a) - scoreOption(b) : 0));

  const formattedCustom = trimmed
    ? formatValue
      ? formatValue(trimmed)
      : trimmed
    : "";
  const exactInOptions = options.some(
    (opt) => opt.toLowerCase() === formattedCustom.toLowerCase(),
  );
  const exactInSelected =
    formattedCustom !== "" && selectedLower.has(formattedCustom.toLowerCase());

  const showCustomCreate =
    allowCustom &&
    formattedCustom.length > 0 &&
    !exactInOptions &&
    !exactInSelected;

  type DropdownItem =
    { kind: "option"; value: string } | { kind: "create"; value: string };

  const items: DropdownItem[] = [
    ...matchingOptions.slice(0, 12).map((value) => ({
      kind: "option" as const,
      value,
    })),
    ...(showCustomCreate
      ? [{ kind: "create" as const, value: formattedCustom }]
      : []),
  ];

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  function commitValue(raw: string) {
    if (disabled) return;
    const trimmedRaw = raw.trim();
    if (!trimmedRaw) return;

    const exactOption = options.some(
      (opt) => opt.toLowerCase() === trimmedRaw.toLowerCase(),
    );
    const segments =
      trimmedRaw.includes(",") && !exactOption
        ? trimmedRaw.split(",")
        : [trimmedRaw];

    let next = [...values];
    const added: string[] = [];
    let duplicateValue: string | undefined;

    for (const part of segments) {
      const res = addUniqueChip(next, part, formatValue);
      next = res.items;
      if (res.status === "added" && res.value) {
        added.push(res.value);
      } else if (res.status === "duplicate" && res.value) {
        duplicateValue = res.value;
      }
    }

    if (added.length > 0) {
      onChange(next);
      setAnnouncement(
        `Added ${added.join(", ")}. ${next.length} selected for ${label}.`,
      );
    } else if (duplicateValue) {
      setAnnouncement(`${duplicateValue} is already selected.`);
    }

    setQuery("");
    setActiveIndex(-1);
  }

  function removeValue(target: string) {
    if (disabled) return;
    const next = values.filter((item) => item !== target);
    onChange(next);
    setAnnouncement(
      `Removed ${target}. ${next.length} remaining for ${label}.`,
    );
  }

  function handleBlur(event: React.FocusEvent<HTMLDivElement>) {
    const nextFocus = event.relatedTarget as Node | null;
    if (
      wrapperRef.current &&
      nextFocus &&
      wrapperRef.current.contains(nextFocus)
    ) {
      return;
    }
    if (query.trim()) {
      commitValue(query);
    }
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(items.length > 0 ? 0 : -1);
      } else if (items.length > 0) {
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(items.length > 0 ? items.length - 1 : -1);
      } else if (items.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
      }
      return;
    }

    if (event.key === "Enter") {
      if (open && activeIndex >= 0 && items[activeIndex]) {
        event.preventDefault();
        commitValue(items[activeIndex].value);
        setOpen(false);
        return;
      }
      if (query.trim()) {
        event.preventDefault();
        commitValue(query);
        setOpen(false);
        return;
      }
      if (open) {
        event.preventDefault();
        setOpen(false);
      }
      return;
    }

    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      }
      return;
    }

    if (event.key === "Backspace" && !query && values.length > 0) {
      event.preventDefault();
      removeValue(values[values.length - 1]);
    }
  }

  const activeDescendant =
    open && activeIndex >= 0 && items[activeIndex]
      ? `${listboxId}-opt-${activeIndex}`
      : undefined;

  const chipStyle =
    chipTone === "accent"
      ? "border-[#c4dbf7] bg-accent-soft text-ink"
      : "border-line-strong/45 bg-surface text-ink";

  return (
    <div
      ref={wrapperRef}
      onBlur={handleBlur}
      className="relative"
      data-testid={testId}
    >
      <label
        htmlFor={id}
        title={hint}
        className="label flex items-baseline justify-between gap-2"
      >
        <span>{label}</span>
        {values.length > 0 && (
          <span className="num text-[11px] font-medium text-ink-3">
            {values.length}
          </span>
        )}
      </label>
      {hint && (
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      )}

      <div
        className={`rounded-xl border px-2.5 py-1.5 transition-colors ${
          disabled
            ? "border-line bg-paper text-ink-2"
            : open
              ? "border-accent bg-surface ring-1 ring-accent/25"
              : "border-line-strong/70 bg-surface hover:border-ink-3"
        }`}
      >
        {values.length > 0 && (
          <ul
            aria-label={`${label} selected items`}
            className="mb-2 flex flex-wrap gap-1.5"
          >
            {values.map((item) => (
              <li key={item}>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border pl-2.5 pr-1 text-xs font-medium leading-tight ${chipStyle} ${
                    disabled ? "py-1.5 pr-2.5" : "min-h-9 sm:min-h-8"
                  }`}
                >
                  <span>{item}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => removeValue(item)}
                      aria-label={`Remove ${item}`}
                      className="inline-flex size-7 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-sunk hover:text-ink"
                    >
                      <X aria-hidden className="size-3.5" />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            id={id}
            type="text"
            role="combobox"
            aria-label={label}
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeDescendant}
            aria-describedby={hint ? hintId : undefined}
            disabled={disabled}
            value={query}
            placeholder={values.length === 0 ? placeholder : "Add another…"}
            onFocus={() => {
              if (!disabled) setOpen(true);
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              if (!open) setOpen(true);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            className="min-h-9 w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-3 focus:outline-none disabled:cursor-not-allowed"
          />
          {!disabled && query.trim() && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => commitValue(query)}
              className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-line-strong bg-paper px-2.5 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
            >
              <Plus aria-hidden className="size-3.5" />
              Add
            </button>
          )}
        </div>
      </div>

      {open && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute left-0 right-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-line-strong/60 bg-surface p-1.5 shadow-[0_14px_32px_-18px_rgba(16,36,59,0.28)]"
        >
          {items.length > 0 ? (
            items.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={`${item.kind}-${item.value}`}
                  id={`${listboxId}-opt-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    commitValue(item.value);
                    setOpen(false);
                    inputRef.current?.focus();
                  }}
                  className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? "bg-accent-soft font-medium text-ink"
                      : "text-ink-2 hover:bg-paper hover:text-ink"
                  }`}
                >
                  <span>
                    {item.kind === "create"
                      ? `Add “${item.value}”`
                      : item.value}
                  </span>
                  <span className="text-xs font-medium text-accent">
                    {item.kind === "create" ? "Custom" : "Add"}
                  </span>
                </button>
              );
            })
          ) : (
            <p className="px-3 py-2 text-xs text-ink-3">
              {exactInSelected
                ? `“${formattedCustom}” is already selected.`
                : "No remaining suggestions match. Press Enter to add your own."}
            </p>
          )}
        </div>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

type PendingChipTrayProps = {
  categoryLabel: string;
  items: string[];
  onConfirm: (item: string) => void;
  onEdit?: (oldItem: string, nextItem: string) => void;
  onDismiss: (item: string) => void;
  disabled?: boolean;
};

export function PendingChipTray({
  categoryLabel,
  items,
  onConfirm,
  onEdit,
  onDismiss,
  disabled = false,
}: PendingChipTrayProps) {
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const limit = 12;
  const visibleItems = expanded ? items : items.slice(0, limit);
  const hiddenCount = items.length - visibleItems.length;

  function commitEdit(original: string) {
    const clean = draftText.trim();
    if (clean && onEdit) {
      onEdit(original, clean);
    }
    setEditingItem(null);
    setDraftText("");
  }

  return (
    <div className="mt-2.5 rounded-xl border border-dashed border-line-strong/80 bg-paper px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-mark">
          Pending {categoryLabel.toLowerCase()} ({items.length})
          <span className="ml-2 font-normal text-ink-3">
            Hidden from drafts until confirmed
          </span>
        </p>
        {items.length > limit && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-xs font-semibold text-accent underline underline-offset-2 hover:text-ink"
          >
            {expanded
              ? "Show fewer"
              : `Show all ${items.length} (${hiddenCount} more)`}
          </button>
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {visibleItems.map((item) => {
          if (editingItem === item) {
            return (
              <li
                key={item}
                className="inline-flex items-center gap-1 rounded-full border border-accent bg-surface py-1 pl-2.5 pr-1 text-xs"
              >
                <input
                  type="text"
                  aria-label={`Edit ${item}`}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitEdit(item);
                    } else if (e.key === "Escape") {
                      setEditingItem(null);
                    }
                  }}
                  className="w-28 bg-transparent text-xs text-ink focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => commitEdit(item)}
                  aria-label={`Save ${item}`}
                  className="inline-flex min-h-8 items-center rounded-full bg-accent px-2 font-semibold text-accent-ink"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  aria-label={`Cancel editing ${item}`}
                  className="inline-flex size-8 items-center justify-center rounded-full text-ink-3 hover:bg-sunk"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            );
          }

          return (
            <li
              key={item}
              className="inline-flex items-center gap-1 rounded-full border border-line-strong/60 bg-surface py-1 pl-3 pr-1 text-xs text-ink"
            >
              <span className="font-medium">{item}</span>
              {!disabled && (
                <>
                  <button
                    type="button"
                    onClick={() => onConfirm(item)}
                    aria-label={`Confirm ${item}`}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full bg-accent-soft px-2 font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-ink"
                  >
                    <Check aria-hidden className="size-3" />
                    Confirm
                  </button>
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setDraftText(item);
                      }}
                      aria-label={`Edit ${item}`}
                      className="inline-flex size-8 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-sunk hover:text-ink"
                    >
                      <Edit3 aria-hidden className="size-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDismiss(item)}
                    aria-label={`Dismiss ${item}`}
                    className="inline-flex size-8 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-sunk hover:text-ink"
                  >
                    <X aria-hidden className="size-3.5" />
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
