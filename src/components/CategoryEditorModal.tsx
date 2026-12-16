import React, { useEffect, useState } from 'react';
import { CategoryItem, MovementType } from '../types/ambar';
import { MaterialIcon } from './MaterialIcon';

export const CATEGORY_ICON_OPTIONS = [
  'restaurant',
  'shopping_cart',
  'local_cafe',
  'directions_bus',
  'directions_car',
  'home',
  'bolt',
  'wifi',
  'favorite',
  'school',
  'fitness_center',
  'pets',
  'movie',
  'checkroom',
  'payments',
  'laptop_mac',
  'storefront',
  'undo',
  'shield',
  'flight_takeoff',
  'cottage',
  'savings',
  'work',
  'redeem',
];

interface CategoryEditorModalProps {
  open: boolean;
  type: MovementType;
  editingCategory: CategoryItem | null;
  canDelete?: boolean;
  onClose: () => void;
  onSave: (data: { name: string; icon: string }) => void;
  onDelete?: (id: string) => void;
}

export const CategoryEditorModal: React.FC<CategoryEditorModalProps> = ({
  open,
  type,
  editingCategory,
  canDelete = true,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('restaurant');

  useEffect(() => {
    if (!open) return;
    if (editingCategory) {
      setName(editingCategory.name);
      setIcon(editingCategory.icon);
    } else {
      setName('');
      setIcon(
        type === 'ingreso'
          ? 'payments'
          : type === 'ahorro'
            ? 'savings'
            : 'shopping_cart'
      );
    }
  }, [open, editingCategory, type]);

  if (!open) return null;

  const toneClass =
    type === 'ingreso'
      ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
      : type === 'ahorro'
        ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
        : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    onSave({ name: clean, icon });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {editingCategory ? 'Editar categoría' : 'Nueva categoría'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <MaterialIcon name="close" size={17} />
          </button>
        </div>

        {/* Live minimalist chip preview */}
        <div className="flex items-center justify-center py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container">
          <span
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-lg transition-colors ${toneClass}`}
          >
            <MaterialIcon name={icon} size={18} />
            <span>{name.trim() || 'Vista previa'}</span>
          </span>
        </div>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Nombre
          </span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Mercado, Mascotas, Bono"
            className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Ícono
          </span>
          <div className="grid grid-cols-6 gap-gutter-xs">
            {CATEGORY_ICON_OPTIONS.map((iconName) => {
              const selected = icon === iconName;
              return (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setIcon(iconName)}
                  aria-label={iconName}
                  aria-pressed={selected}
                  className={`h-9 rounded-lg inline-flex items-center justify-center border transition-colors cursor-pointer ${
                    selected
                      ? `${toneClass} border-light-primary dark:border-dark-primary`
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <MaterialIcon name={iconName} size={18} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm pt-gutter-xs">
          {editingCategory && onDelete && (
            <button
              type="button"
              disabled={!canDelete}
              onClick={() => onDelete(editingCategory.id)}
              aria-label={`Eliminar ${editingCategory.name}`}
              title={
                canDelete
                  ? 'Eliminar categoría'
                  : 'Debe quedar al menos una categoría'
              }
              className="w-11 h-11 shrink-0 rounded-full inline-flex items-center justify-center text-light-error dark:text-dark-error bg-light-surface-container dark:bg-dark-surface-container hover:bg-light-error-container dark:hover:bg-dark-error-container disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <MaterialIcon name="delete" size={18} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
          >
            Guardar
          </button>
        </div>
      </form>
    </div>
  );
};
