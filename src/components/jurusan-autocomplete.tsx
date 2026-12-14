"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { GraduationCap, Search, X } from "lucide-react";
import { getFuzzySuggestions } from "@/lib/fuzzy";
import { cn } from "@/lib/utils";

interface JurusanAutocompleteProps {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  size?: "sm" | "lg";
  className?: string;
  id?: string;
}

export function JurusanAutocomplete({
  value,
  options,
  onChange,
  placeholder = "Cari jurusan (mis. Teknik Informatika, Akuntansi)...",
  size = "sm",
  className,
  id,
}: JurusanAutocompleteProps) {
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;
  const [draftValue, setDraftValue] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const inputValue = draftValue ?? value;

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setDraftValue(null);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const suggestions = useMemo(
    () => getFuzzySuggestions(inputValue, options, 7),
    [inputValue, options]
  );

  const isTypoCorrected =
    inputValue.trim().length >= 2 &&
    suggestions.length > 0 &&
    !suggestions[0].value
      .toLowerCase()
      .includes(inputValue.trim().toLowerCase());

  const handleSelect = (selected: string) => {
    setDraftValue(null);
    onChange(selected);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleClear = () => {
    setDraftValue(null);
    onChange("");
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        handleSelect(suggestions[activeIndex].value);
      } else {
        const nextVal = inputValue.trim();
        setDraftValue(null);
        onChange(nextVal);
        setOpen(false);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative flex items-center">
        {size === "lg" ? (
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
        ) : (
          <GraduationCap className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
        )}
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          value={inputValue}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setDraftValue(next);
            setOpen(true);
            setActiveIndex(-1);
            if (!next.trim()) {
              setDraftValue(null);
              onChange("");
            }
          }}
          onBlur={() => {
            if (draftValue !== null) {
              const trimmed = draftValue.trim();
              setDraftValue(null);
              if (trimmed !== value) {
                onChange(trimmed);
              }
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={cn(
            "w-full rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-600/15",
            size === "lg"
              ? "h-11 pl-10 pr-9 text-sm shadow-xs"
              : "h-9 pl-8.5 pr-8 text-xs"
          )}
        />
        {inputValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Hapus jurusan"
            className="absolute right-2.5 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          {isTypoCorrected && (
            <div className="border-b border-slate-100 bg-blue-50 px-3 py-1.5 text-[11px] font-medium text-blue-700">
              Saran terdekat untuk &ldquo;{inputValue.trim()}&rdquo;:
            </div>
          )}
          {suggestions.length > 0 ? (
            <ul
              id={listboxId}
              role="listbox"
              className="max-h-56 overflow-y-auto py-1"
            >
              {suggestions.map((item, index) => {
                const isSelected =
                  item.value.toLowerCase() === value.toLowerCase();
                return (
                  <li key={item.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(item.value);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                        index === activeIndex || isSelected
                          ? "bg-blue-50 text-blue-700 font-medium"
                          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <span className="truncate">{item.value}</span>
                      {isSelected && (
                        <span className="text-[10px] font-semibold text-blue-600">
                          Aktif
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-3 py-3 text-xs text-slate-500">
              Tidak ada saran untuk &ldquo;{inputValue}&rdquo;. Tekan Enter
              untuk tetap mencari.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
