import React, { useRef, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PeriodId } from '../types/ambar';
import { formatBCVRate } from '../utils/format';
import { MaterialIcon } from './MaterialIcon';

interface SettingsViewProps {
  period: PeriodId;
  darkMode: boolean;
  hideAmounts: boolean;
  bcvRate: number;
  bcvUpdatedAt: string;
  bcvLoading: boolean;
  onRefreshBCV: () => void;
  onCyclePeriod: () => void;
  onToggleDarkMode: () => void;
  onToggleHideAmounts: () => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onRestoreJSON: (raw: string) => boolean;
  onNavigateResumen: () => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  period,
  darkMode,
  hideAmounts,
  bcvRate,
  bcvUpdatedAt,
  bcvLoading,
  onRefreshBCV,
  onCyclePeriod,
  onToggleDarkMode,
  onToggleHideAmounts,
  onExportJSON,
  onExportCSV,
  onRestoreJSON,
  onNavigateResumen,
  onLogout,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  };

  const handleInstallClick = async () => {
    if (isInstalled) {
      triggerToast('Ambar ya está instalada en este dispositivo');
      return;
    }
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        triggerToast('Ambar agregada a tu pantalla de inicio');
      }
      return;
    }
    setShowGuideModal(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onRestoreJSON(String(reader.result || ''));
      triggerToast(
        ok
          ? 'Respaldo restaurado correctamente'
          : 'El archivo no tiene un formato válido de Ambar'
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formattedUpdated = (() => {
    try {
      const d = new Date(bcvUpdatedAt);
      if (Number.isNaN(d.getTime())) return 'Hoy';
      return d.toLocaleDateString('es-VE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return 'Hoy';
    }
  })();

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* MOBILE VIEW (< lg) */}
      <div className="lg:hidden w-full max-w-md mx-auto flex flex-col flex-1 justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={onNavigateResumen}
                aria-label="Volver al resumen"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <MaterialIcon name="arrow_back" size={20} />
              </button>
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Ajustes
              </h1>
            </div>

            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={onCyclePeriod}
                className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm whitespace-nowrap cursor-pointer"
              >
                {period}
              </button>
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-pressed={darkMode}
                aria-label={
                  darkMode
                    ? 'Cambiar a modo claro'
                    : 'Cambiar a modo oscuro cálido'
                }
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <MaterialIcon
                  name={darkMode ? 'light_mode' : 'bedtime'}
                  size={20}
                />
              </button>
            </div>
          </header>

          {/* PWA Installation Card */}
          <section className="rounded-lg bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 shrink-0 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
                <MaterialIcon name="install_mobile" size={20} />
              </span>
              <div className="flex flex-col">
                <h2 className="font-title text-title-md text-saving-fg dark:text-dark-saving-fg">
                  Instalar en tu dispositivo
                </h2>
                <p className="font-body text-body-md text-saving-fg dark:text-dark-saving-fg">
                  Úsala sin conexión desde tu inicio.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleInstallClick}
                className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-colors hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container cursor-pointer"
              >
                <MaterialIcon
                  name={isInstalled ? 'check_circle' : 'download'}
                  size={18}
                />
                <span>
                  {isInstalled
                    ? 'Instalada'
                    : isIOS
                      ? 'Instalar en iOS'
                      : 'Instalar app'}
                </span>
              </button>
            </div>
          </section>

          {/* Appearance Section */}
          <section className="flex flex-col gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
              Apariencia
            </h2>

            <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-9 h-9 rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg inline-flex items-center justify-center">
                    <MaterialIcon name="bedtime" size={18} />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Modo nocturno suave
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Tonos cálidos oscuros sin contraste duro
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={darkMode}
                  aria-label="Activar modo nocturno suave"
                  onClick={onToggleDarkMode}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-state-change cursor-pointer ${
                    darkMode
                      ? 'bg-light-primary dark:bg-dark-primary'
                      : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform duration-state-change ${
                      darkMode
                        ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                        : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                    }`}
                  />
                </button>
              </div>

              <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center">
                    <MaterialIcon name="visibility_off" size={18} />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Ocultar montos al abrir
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Mayor privacidad en lugares públicos
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hideAmounts}
                  aria-label="Ocultar montos al abrir"
                  onClick={() => {
                    onToggleHideAmounts();
                    triggerToast(
                      !hideAmounts
                        ? 'Montos ocultos al abrir'
                        : 'Montos visibles al abrir'
                    );
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-state-change cursor-pointer ${
                    hideAmounts
                      ? 'bg-light-primary dark:bg-dark-primary'
                      : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform duration-state-change ${
                      hideAmounts
                        ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                        : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Currency & BCV API Section */}
          <section className="flex flex-col gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
              Moneda y tasa BCV
            </h2>

            <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Bolívares (Bs. / VES)
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  1 USD BCV = {formatBCVRate(bcvRate)} · {formattedUpdated}
                </span>
              </div>
              <button
                type="button"
                disabled={bcvLoading}
                onClick={() => {
                  onRefreshBCV();
                  triggerToast('Consultando tasa oficial BCV...');
                }}
                className="min-h-[40px] inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <MaterialIcon
                  name="sync"
                  size={16}
                  className={bcvLoading ? 'animate-spin' : ''}
                />
                <span>{bcvLoading ? 'Actualizando' : 'Actualizar BCV'}</span>
              </button>
            </div>
          </section>

          {/* Backup & Export Section */}
          <section className="flex flex-col gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
              Respaldo y datos
            </h2>

            <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              <button
                type="button"
                onClick={() => {
                  onExportJSON();
                  triggerToast('Respaldo JSON descargado');
                }}
                className="w-full p-gutter-md flex items-center justify-between gap-gutter-sm text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors rounded-t-lg cursor-pointer"
              >
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-9 h-9 rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg inline-flex items-center justify-center">
                    <MaterialIcon name="cloud_download" size={18} />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Exportar respaldo
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Guarda tus movimientos en JSON
                    </span>
                  </div>
                </div>
                <MaterialIcon
                  name="chevron_right"
                  size={20}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  onExportCSV();
                  triggerToast('Archivo CSV descargado');
                }}
                className="w-full p-gutter-md flex items-center justify-between gap-gutter-sm text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-9 h-9 rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg inline-flex items-center justify-center">
                    <MaterialIcon name="table_view" size={18} />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Exportar tabla CSV
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Incluye monto en Bs. y equivalente USD BCV
                    </span>
                  </div>
                </div>
                <MaterialIcon
                  name="chevron_right"
                  size={20}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-gutter-md flex items-center justify-between gap-gutter-sm text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors rounded-b-lg cursor-pointer"
              >
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-9 h-9 rounded-full bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg inline-flex items-center justify-center">
                    <MaterialIcon name="upload_file" size={18} />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Restaurar copia
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Recupera datos desde un archivo local
                    </span>
                  </div>
                </div>
                <MaterialIcon
                  name="chevron_right"
                  size={20}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                />
              </button>
            </div>
          </section>

          {/* Session Sign-out on Mobile */}
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg hover:bg-expense-bg hover:text-expense-fg transition-colors cursor-pointer"
          >
            <MaterialIcon name="logout" size={18} />
            <span>Cerrar sesión</span>
          </button>
        </div>

        {toastMsg && (
          <div
            role="status"
            className="px-gutter-md py-gutter-sm rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm text-center"
          >
            {toastMsg}
          </div>
        )}
      </div>

      {/* DESKTOP VIEW (>= lg) */}
      <section className="hidden lg:flex flex-col gap-gutter-md max-w-2xl">
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Ajustes y PWA
        </h1>

        <div className="rounded-lg bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg p-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col">
            <span className="font-title text-title-md">
              Instalar Ambar en escritorio
            </span>
            <span className="font-body text-body-md">
              Úsala como app independiente y sin conexión.
            </span>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isInstalled
              ? 'Instalada'
              : isIOS
                ? 'Instalar en iOS'
                : 'Instalar app'}
          </button>
        </div>

        <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
          <div className="p-gutter-md flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Modo nocturno suave
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tonos cálidos oscuros sin contraste duro
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              aria-label="Activar modo nocturno suave"
              onClick={onToggleDarkMode}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-light-primary dark:bg-dark-primary'
                  : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full transition-transform ${
                  darkMode
                    ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                    : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                }`}
              />
            </button>
          </div>

          <div className="p-gutter-md flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Ocultar montos al abrir
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Mayor privacidad en lugares públicos
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hideAmounts}
              aria-label="Ocultar montos al abrir"
              onClick={() => {
                onToggleHideAmounts();
                triggerToast(
                  !hideAmounts
                    ? 'Montos ocultos al abrir'
                    : 'Montos visibles al abrir'
                );
              }}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                hideAmounts
                  ? 'bg-light-primary dark:bg-dark-primary'
                  : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full transition-transform ${
                  hideAmounts
                    ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                    : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                }`}
              />
            </button>
          </div>

          <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Moneda y referencia BCV
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                Bolívares (Bs.) · 1 USD BCV = {formatBCVRate(bcvRate)} (
                {formattedUpdated})
              </span>
            </div>
            <button
              type="button"
              disabled={bcvLoading}
              onClick={() => {
                onRefreshBCV();
                triggerToast('Consultando tasa oficial BCV...');
              }}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <MaterialIcon
                name="sync"
                size={16}
                className={bcvLoading ? 'animate-spin' : ''}
              />
              <span>{bcvLoading ? 'Actualizando' : 'Actualizar tasa BCV'}</span>
            </button>
          </div>

          <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Respaldo y datos
            </span>
            <div className="flex flex-wrap gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  onExportJSON();
                  triggerToast('Respaldo JSON descargado');
                }}
                className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Exportar respaldo
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportCSV();
                  triggerToast('Archivo CSV descargado');
                }}
                className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Exportar CSV
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Restaurar copia
              </button>
            </div>
          </div>
        </div>

        {toastMsg && (
          <div
            role="status"
            className="px-gutter-md py-gutter-sm rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm text-center"
          >
            {toastMsg}
          </div>
        )}
      </section>

      {/* Install Instructions Modal */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              {isIOS
                ? 'Instalar en iPhone / iPad'
                : 'Instalar Ambar como aplicación'}
            </h3>
            {isIOS ? (
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                1. Toca el botón <strong>Compartir</strong> en la barra de
                Safari.
                <br />
                2. Desliza hacia abajo y selecciona{' '}
                <strong>Agregar a inicio</strong>.
              </p>
            ) : (
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Abre el menú de tu navegador (o el ícono de instalación en la
                barra de direcciones) y selecciona{' '}
                <strong>Instalar Ambar</strong> para usarla como ventana
                independiente sin conexión.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
