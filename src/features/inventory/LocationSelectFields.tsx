import { useEffect, useRef, useState } from 'react';
import { SelectField } from '../../library';
import { listAllInventoryLocationEntities } from '../../services/api';
import type { InventoryLocationEntityDto } from '../../services/api/dto';
import { errorText } from '../shared/display';

export interface InventoryLocationSelection {
  sgbId: string;
  ebId: string;
  placeId: string;
}

interface LocationSelectFieldsProps {
  idPrefix: string;
  value: InventoryLocationSelection;
  onChange: (selection: InventoryLocationSelection) => void;
  onApiError: (error: unknown) => void;
}

const isAbortError = (error: unknown) =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';

export function LocationSelectFields({ idPrefix, value, onChange, onApiError }: LocationSelectFieldsProps) {
  const onApiErrorRef = useRef(onApiError);
  const [sgbs, setSgbs] = useState<InventoryLocationEntityDto[]>([]);
  const [ebs, setEbs] = useState<InventoryLocationEntityDto[]>([]);
  const [places, setPlaces] = useState<InventoryLocationEntityDto[]>([]);
  const [sgbLoading, setSgbLoading] = useState(true);
  const [ebLoading, setEbLoading] = useState(false);
  const [placeLoading, setPlaceLoading] = useState(false);
  const [sgbError, setSgbError] = useState('');
  const [ebError, setEbError] = useState('');
  const [placeError, setPlaceError] = useState('');

  useEffect(() => {
    onApiErrorRef.current = onApiError;
  }, [onApiError]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setSgbLoading(true);
    setSgbError('');
    void listAllInventoryLocationEntities({ level: 'sgb' }, { signal: controller.signal })
      .then((result) => { if (active) setSgbs(result); })
      .catch((failure: unknown) => {
        if (active && !isAbortError(failure)) {
          setSgbError(errorText(failure));
          onApiErrorRef.current(failure);
        }
      })
      .finally(() => { if (active) setSgbLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    setEbs([]);
    setPlaces([]);
    setEbError('');
    setPlaceError('');
    if (!value.sgbId) {
      setEbLoading(false);
      setPlaceLoading(false);
      return undefined;
    }

    let active = true;
    const controller = new AbortController();
    setEbLoading(true);
    void listAllInventoryLocationEntities(
      { level: 'eb', parentId: value.sgbId },
      { signal: controller.signal },
    )
      .then((result) => { if (active) setEbs(result); })
      .catch((failure: unknown) => {
        if (active && !isAbortError(failure)) {
          setEbError(errorText(failure));
          onApiErrorRef.current(failure);
        }
      })
      .finally(() => { if (active) setEbLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [value.sgbId]);

  useEffect(() => {
    setPlaces([]);
    setPlaceError('');
    if (!value.ebId) {
      setPlaceLoading(false);
      return undefined;
    }

    let active = true;
    const controller = new AbortController();
    setPlaceLoading(true);
    void listAllInventoryLocationEntities(
      { level: 'place', parentId: value.ebId },
      { signal: controller.signal },
    )
      .then((result) => { if (active) setPlaces(result); })
      .catch((failure: unknown) => {
        if (active && !isAbortError(failure)) {
          setPlaceError(errorText(failure));
          onApiErrorRef.current(failure);
        }
      })
      .finally(() => { if (active) setPlaceLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [value.ebId]);

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SelectField
        id={`${idPrefix}-sgb`}
        label="SGB"
        required
        value={value.sgbId}
        onChange={(event) => onChange({ sgbId: event.target.value, ebId: '', placeId: '' })}
        disabled={sgbLoading || Boolean(sgbError)}
        error={sgbError || undefined}
        options={sgbs.map((sgb) => ({ value: sgb.id, label: sgb.identifier }))}
        placeholder={sgbLoading ? 'Carregando SGBs…' : 'Selecione um SGB'}
      />
      <SelectField
        id={`${idPrefix}-eb`}
        label="EB"
        required
        value={value.ebId}
        onChange={(event) => onChange({ ...value, ebId: event.target.value, placeId: '' })}
        disabled={!value.sgbId || ebLoading || Boolean(ebError)}
        error={ebError || undefined}
        options={ebs.map((eb) => ({ value: eb.id, label: `EB ${eb.identifier}` }))}
        placeholder={ebLoading ? 'Carregando EBs…' : 'Selecione uma EB'}
      />
      <SelectField
        id={`${idPrefix}-place`}
        label="Local"
        required
        value={value.placeId}
        onChange={(event) => onChange({ ...value, placeId: event.target.value })}
        disabled={!value.ebId || placeLoading || Boolean(placeError)}
        error={placeError || undefined}
        options={places.map((place) => ({ value: place.id, label: place.identifier }))}
        placeholder={placeLoading ? 'Carregando locais…' : 'Selecione um local'}
      />
    </div>
  );
}
