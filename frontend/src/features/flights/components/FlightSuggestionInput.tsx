import { Plane, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { useFlightSuggestions } from "../hooks/useFlights";
import type {
  FlightSuggestionItem,
  FlightSuggestionType,
} from "../types/flight.types";

interface FlightSuggestionInputProps {
  id: string;
  label: string;
  type: FlightSuggestionType;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder: string;
  icon?: ReactNode;
  className?: string;
}

export function FlightSuggestionInput({
  id,
  label,
  type,
  value,
  onChange,
  placeholder,
  icon,
  className = "",
}: FlightSuggestionInputProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState(value);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(value), 160);
    return () => window.clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const {
    data: suggestions = [],
    isFetching,
    isError,
  } = useFlightSuggestions(type, debouncedQuery, isOpen);

  const handleSelect = (item: FlightSuggestionItem) => {
    const selectedValue = type === "airport" ? item.iata_code : item.name;
    onChange(selectedValue);
    setDebouncedQuery(selectedValue);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0,
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1,
      );
    } else if (event.key === "Enter" && highlightedIndex >= 0) {
      event.preventDefault();
      const chosen = suggestions[highlightedIndex];
      if (chosen) handleSelect(chosen);
    } else if (event.key === "Escape") {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
      >
        {icon}
        <span>{label}</span>
      </label>

      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-controls={`${id}-listbox`}
          autoComplete="off"
          value={value}
          onFocus={() => {
            setIsOpen(true);
            setHighlightedIndex(-1);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 pr-8 text-sm text-[#1E2C35] placeholder:text-[#8B9CA7] transition focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
        />

        {value && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => {
              onChange("");
              setDebouncedQuery("");
              setHighlightedIndex(-1);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#7C9BAE] transition hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isOpen && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-2xl border border-[#C9D6DE] bg-white/95 p-1.5 shadow-xl shadow-[#334856]/12 backdrop-blur-xl"
        >
          {isFetching && suggestions.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#5E717D]">
              Finding matching {type === "airport" ? "airports" : "airlines"}...
            </div>
          ) : isError ? (
            <div className="px-3 py-2.5 text-xs text-[#5E717D]">
              Suggestions unavailable right now — you can still type and search directly.
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#5E717D]">
              No matching {type === "airport" ? "airports" : "airlines"} found.
            </div>
          ) : (
            suggestions.map((item, idx) => {
              const isActive = idx === highlightedIndex;
              return (
                <button
                  key={`${item.iata_code}-${item.name}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(item);
                  }}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                    isActive
                      ? "bg-[#E6EEF2] text-[#1E2C35]"
                      : "text-[#1E2C35] hover:bg-[#F3F6F8]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex min-w-[2.4rem] shrink-0 items-center justify-center rounded-lg border border-[#D5E0E6] bg-[#F6F8F9] px-1.5 py-0.5 text-[11px] font-semibold tracking-wider text-[#334856]">
                      {item.iata_code || <Plane className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#1E2C35]">
                        {type === "airport" && item.city
                          ? `${item.city} — ${item.name}`
                          : item.name}
                      </p>
                      {type === "airport" && item.country_code && (
                        <p className="text-[10px] uppercase tracking-wider text-[#6E808C]">
                          IATA {item.iata_code} • {item.country_code}
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

