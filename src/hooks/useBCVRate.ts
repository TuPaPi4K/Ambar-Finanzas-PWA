import { useCallback, useEffect, useState } from 'react';

export interface BCVRateState {
  rate: number;
  updatedAt: string;
  source: string;
  loading: boolean;
  error: string | null;
}

const BCV_CACHE_KEY = 'ambar_bcv_rate_v1';
const BCV_API_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';
const FALLBACK_RATE = 939.7554;

interface CachedBCV {
  rate: number;
  updatedAt: string;
  source: string;
}

function readCachedBCV(): CachedBCV {
  try {
    const raw = localStorage.getItem(BCV_CACHE_KEY);
    if (!raw) {
      return {
        rate: FALLBACK_RATE,
        updatedAt: new Date().toISOString(),
        source: 'BCV Oficial (referencia local)',
      };
    }
    const parsed = JSON.parse(raw) as Partial<CachedBCV>;
    if (typeof parsed.rate === 'number' && parsed.rate > 0) {
      return {
        rate: parsed.rate,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        source: parsed.source || 'BCV Oficial',
      };
    }
  } catch {
    // ignore
  }
  return {
    rate: FALLBACK_RATE,
    updatedAt: new Date().toISOString(),
    source: 'BCV Oficial (referencia local)',
  };
}

export function useBCVRate() {
  const initial = readCachedBCV();
  const [state, setState] = useState<BCVRateState>({
    rate: initial.rate,
    updatedAt: initial.updatedAt,
    source: initial.source,
    loading: false,
    error: null,
  });

  const refreshRate = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await fetch(BCV_API_URL, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        promedio?: number | null;
        venta?: number | null;
        compra?: number | null;
        fechaActualizacion?: string;
        fuente?: string;
      };
      const nextRate = Number(data.promedio ?? data.venta ?? data.compra);
      if (!Number.isFinite(nextRate) || nextRate <= 0) {
        throw new Error('Tasa inválida');
      }
      const nextCache: CachedBCV = {
        rate: nextRate,
        updatedAt: data.fechaActualizacion || new Date().toISOString(),
        source: 'BCV Oficial · ve.dolarapi.com',
      };
      try {
        localStorage.setItem(BCV_CACHE_KEY, JSON.stringify(nextCache));
      } catch {
        // ignore
      }
      setState({
        ...nextCache,
        loading: false,
        error: null,
      });
    } catch {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: 'Sin conexión para actualizar; usando última tasa BCV guardada.',
      }));
    }
  }, []);

  useEffect(() => {
    void refreshRate();
  }, [refreshRate]);

  return {
    ...state,
    refreshRate,
  };
}
