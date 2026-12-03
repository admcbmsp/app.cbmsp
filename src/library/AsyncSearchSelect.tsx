import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { InputField } from './InputField';
import { Icon } from './Icon';
import type { ControlHeight } from './utils/controlHeight';

const defaultSearchErrorText = (failure: unknown) => failure instanceof Error
  ? failure.message
  : 'Não foi possível buscar alternativas. Tente novamente.';
const SEARCH_DEBOUNCE_MS = 250;

export interface AsyncSearchSelectProps<T> {
  value: string;
  onChange: (value: string) => void;
  search: (query: string, options: { signal: AbortSignal }) => Promise<T[]>;
  getOptionLabel: (option: T) => string;
  onSelectionPendingChange?: (pending: boolean) => void;
  onOptionsChange?: (options: T[]) => void;
  onLoadingChange?: (loading: boolean) => void;
  onApiError: (error: unknown) => void;
  formatSearchError?: (error: unknown) => string;
  disabled?: boolean;
  error?: string;
  id?: string;
  label: string;
  className?: string;
  height?: ControlHeight;
  showSearchIcon?: boolean;
  required?: boolean;
  placeholder?: string;
  minLength?: number;
  searchingMessage?: string;
  noResultsMessage?: string;
  resultsLabel?: string;
  maxLength?: number;
}

export function AsyncSearchSelect<T>({
  value,
  onChange,
  search,
  getOptionLabel,
  onSelectionPendingChange,
  onOptionsChange,
  onLoadingChange,
  onApiError,
  formatSearchError = defaultSearchErrorText,
  disabled = false,
  error,
  id,
  label,
  className = 'relative',
  height,
  showSearchIcon = false,
  required = false,
  placeholder,
  minLength = 3,
  searchingMessage = 'Buscando…',
  noResultsMessage = 'Nenhuma alternativa encontrada.',
  resultsLabel = 'Alternativas encontradas',
  maxLength,
}: AsyncSearchSelectProps<T>) {
  const listboxId = useId();
  const [inputValue, setInputValue] = useState(value);
  const [isEditing, setIsEditing] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const callbacks = useRef({ onApiError, onLoadingChange, onOptionsChange, formatSearchError });
  callbacks.current = { onApiError, onLoadingChange, onOptionsChange, formatSearchError };
  const query = inputValue.trim();

  useEffect(() => {
    if (!isEditing) setInputValue(value);
  }, [isEditing, value]);

  useEffect(() => {
    if (isEditing) {
      setOptions([]);
      callbacks.current.onOptionsChange?.([]);
      setSearchError('');
      setActiveIndex(-1);
    }

    if (!isEditing || query.length < minLength) {
      setLoading(false);
      callbacks.current.onLoadingChange?.(false);
      return;
    }

    let active = true;
    const controller = new AbortController();
    setLoading(true);
    callbacks.current.onLoadingChange?.(true);
    const timer = window.setTimeout(() => {
      void search(query, { signal: controller.signal })
        .then((result) => {
          if (!active) return;
          setOptions(result);
          callbacks.current.onOptionsChange?.(result);
        })
        .catch((failure: unknown) => {
          if (!active || controller.signal.aborted) return;
          callbacks.current.onApiError(failure);
          setSearchError(callbacks.current.formatSearchError(failure));
        })
        .finally(() => {
          if (active) {
            setLoading(false);
            callbacks.current.onLoadingChange?.(false);
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    isEditing,
    minLength,
    query,
    search,
  ]);

  const selectOption = (option: T) => {
    const selectedValue = getOptionLabel(option).trim();
    setInputValue(selectedValue);
    setIsEditing(false);
    setIsOpen(false);
    setActiveIndex(-1);
    setLoading(false);
    onLoadingChange?.(false);
    onSelectionPendingChange?.(false);
    onChange(selectedValue);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && options.length) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => current >= options.length - 1 ? 0 : current + 1);
    } else if (event.key === 'ArrowUp' && options.length) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => current <= 0 ? options.length - 1 : current - 1);
    } else if (event.key === 'Enter' && isOpen && activeIndex >= 0) {
      event.preventDefault();
      selectOption(options[activeIndex]);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const showSuggestions = isOpen && isEditing && query.length >= minLength;
  const hasOptions = showSuggestions && options.length > 0;

  return (
    <div className={className}>
      {showSearchIcon && (
        <Icon
          name="search"
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
      )}
      <InputField
        id={id}
        label={label}
        aria-label={!label ? placeholder : undefined}
        height={height}
        className={showSearchIcon ? 'pl-10' : undefined}
        value={inputValue}
        required={required}
        maxLength={maxLength}
        disabled={disabled}
        error={error}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={handleKeyDown}
        onChange={(event) => {
          const nextValue = event.target.value;
          setInputValue(nextValue);
          setIsEditing(true);
          setIsOpen(true);
          onSelectionPendingChange?.(nextValue.trim().length > 0);
          onChange(nextValue);
        }}
        autoComplete="off"
        placeholder={placeholder}
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-expanded={showSuggestions}
        aria-controls={hasOptions ? listboxId : undefined}
        aria-activedescendant={hasOptions && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
      />

      {showSuggestions && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          {loading && <p role="status" className="px-4 py-3 text-sm text-slate-500">{searchingMessage}</p>}
          {!loading && searchError && <p role="status" className="px-4 py-3 text-sm text-rose-700">{searchError}</p>}
          {!loading && !searchError && query.length >= minLength && options.length === 0 && (
            <p role="status" className="px-4 py-3 text-sm text-slate-500">{noResultsMessage}</p>
          )}
          {options.length > 0 && (
            <ul id={listboxId} role="listbox" aria-label={resultsLabel} className="max-h-60 overflow-y-auto py-1">
              {options.map((option, index) => {
                const optionLabel = getOptionLabel(option);
                return (
                  <li key={`${optionLabel}-${index}`}>
                    <button
                      id={`${listboxId}-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={activeIndex === index}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectOption(option)}
                      className={`w-full px-4 py-2.5 text-left text-sm ${activeIndex === index ? 'bg-[var(--color-hover)] text-slate-950' : 'text-slate-700 hover:bg-slate-50'}`}
                    >
                      {optionLabel}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
