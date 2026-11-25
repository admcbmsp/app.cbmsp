import { KeyboardEvent, useEffect, useId, useState } from 'react';
import { InputField } from '../../library';
import { searchProfileUnits } from '../../services/api';
import type { ProfileUnitOptionDto } from '../../services/api/dto';
import { errorText } from '../shared/display';
import type { ProfileUnitSelectProps } from './profile.types';

export function ProfileUnitSelect({
  value,
  disabled,
  error,
  onChange,
  onSelectionPendingChange,
  onApiError,
  id = 'profile-unit',
  label = 'Unidade',
  className = 'relative sm:col-span-2',
  required = true,
  placeholder = 'Digite o nome da unidade',
  description = 'Digite ao menos 3 caracteres do nome da unidade para buscar opções.',
}: ProfileUnitSelectProps) {
  const listboxId = useId();
  const [inputValue, setInputValue] = useState(value);
  const [isEditing, setIsEditing] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<ProfileUnitOptionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const query = inputValue.trim();

  useEffect(() => {
    if (!isEditing) {
      setInputValue(value);
    }
  }, [isEditing, value]);

  useEffect(() => {
    setOptions([]);
    setSearchError('');
    setActiveIndex(-1);

    if (!isEditing || query.length < 3) {
      setLoading(false);
      return;
    }

    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      void searchProfileUnits(query, { signal: controller.signal })
        .then((result) => {
          if (!active) return;
          const uniqueOptions = new Map<string, ProfileUnitOptionDto>();
          result.items.forEach((option) => {
            const name = option.name.trim();
            const key = name.toLocaleLowerCase('pt-BR');
            if (name && !uniqueOptions.has(key)) uniqueOptions.set(key, { name });
          });
          setOptions(Array.from(uniqueOptions.values()));
        })
        .catch((failure: unknown) => {
          if (!active || controller.signal.aborted) return;
          onApiError(failure);
          setSearchError(errorText(failure));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isEditing, onApiError, query]);

  const selectOption = (option: ProfileUnitOptionDto) => {
    const name = option.name.trim();
    setInputValue(name);
    setIsEditing(false);
    setIsOpen(false);
    setOptions([]);
    setActiveIndex(-1);
    onSelectionPendingChange(false);
    onChange(name);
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

  const normalizedQueryLength = query.length;
  const showSuggestions = isOpen && isEditing;

  return (
    <div className={className}>
      <InputField
        id={id}
        label={label}
        value={inputValue}
        required={required}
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
          onSelectionPendingChange(nextValue.trim().length > 0);
          onChange('');
        }}
        autoComplete="off"
        placeholder={placeholder}
        description={description}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showSuggestions}
        aria-controls={showSuggestions ? listboxId : undefined}
        aria-activedescendant={showSuggestions && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
      />

      {showSuggestions && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          {loading && <p role="status" className="px-4 py-3 text-sm text-slate-500">Buscando unidades…</p>}
          {!loading && !searchError && normalizedQueryLength < 3 && (
            <p role="status" className="px-4 py-3 text-sm text-slate-500">Digite mais {3 - normalizedQueryLength} caracteres do nome da unidade.</p>
          )}
          {!loading && !searchError && normalizedQueryLength >= 3 && options.length === 0 && (
            <p role="status" className="px-4 py-3 text-sm text-slate-500">Nenhuma unidade encontrada.</p>
          )}
          {!loading && !searchError && options.length > 0 && (
            <ul id={listboxId} role="listbox" aria-label="Unidades encontradas" className="max-h-60 overflow-y-auto py-1">
              {options.map((option, index) => (
                <li key={option.name}>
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
                    {option.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
