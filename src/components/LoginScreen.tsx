import React, { useState } from 'react';
import { AmbarLogo } from './AmbarLogo';
import { MaterialIcon } from './MaterialIcon';

interface LoginScreenProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogin: (username: string) => void;
  defaultUsername?: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  darkMode,
  onToggleDarkMode,
  onLogin,
  defaultUsername = '',
}) => {
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    window.setTimeout(() => {
      onLogin(username);
      setSubmitting(false);
    }, 450);
  };

  return (
    <div className="min-h-screen w-full bg-light-surface-container-low dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-state-change">
      <button
        type="button"
        onClick={onToggleDarkMode}
        aria-pressed={darkMode}
        aria-label={
          darkMode
            ? 'Cambiar a modo claro'
            : 'Cambiar a modo oscuro cálido'
        }
        className="fixed top-gutter-md right-gutter-md lg:top-gutter-lg lg:right-gutter-lg inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary cursor-pointer"
      >
        <MaterialIcon name={darkMode ? 'light_mode' : 'bedtime'} size={20} />
      </button>

      <main className="min-h-screen w-full flex flex-col items-center justify-center px-page-margin lg:px-gutter-xl py-gutter-xl">
        <div className="w-full max-w-md lg:max-w-sm flex flex-col gap-gutter-lg">
          <header className="flex flex-col items-center gap-gutter-sm text-center">
            <AmbarLogo className="w-16 h-16" />
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Ambar
            </h1>
          </header>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <label className="flex flex-col gap-gutter-xs w-full">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Usuario
              </span>
              <div className="relative flex items-center">
                <MaterialIcon
                  name="person"
                  size={18}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 pointer-events-none"
                />
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Tu usuario"
                  className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-gutter-xs w-full">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Contraseña
              </span>
              <div className="relative flex items-center">
                <MaterialIcon
                  name="lock"
                  size={18}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 pointer-events-none"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tu contraseña"
                  className="w-full pl-10 pr-11 py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                  className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  <MaterialIcon
                    name={showPassword ? 'visibility_off' : 'visibility'}
                    size={18}
                  />
                </button>
              </div>
            </label>

            {submitting && (
              <div
                role="status"
                className="px-gutter-md py-gutter-xs rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm text-center"
              >
                Ingresando a Ambar...
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-gutter-xs min-h-[44px] inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary active:opacity-90 cursor-pointer disabled:opacity-70"
            >
              <span>Iniciar sesión</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
