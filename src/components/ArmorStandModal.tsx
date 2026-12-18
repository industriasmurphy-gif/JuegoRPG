import { useMemo, useState } from 'react';
import { Camera, Copy, Eye, RotateCw, Search, Sparkles, Trash2, X } from 'lucide-react';
import { CLASS_VENDOR_CATALOGS, CLASS_VENDOR_ORDER } from '../data/classShops';
import { FUTURISTIC_SHOP_OFFERS } from '../data/futuristicShop';
import {
  ALL_REENCARNACION_WINGS,
  ALL_ROYAL_CROWNS,
  FULL_GEM_CLASS_WEAPONS,
  GOLD_TRIMMED_SKULL_HOOD,
  RARITY_META,
  RELIC_SENTINEL_HEART,
  SLOT_LABELS,
  SLOT_SHORT_LABELS,
  STARTER_INVENTORY_ITEMS,
} from '../data/items';
import { CLASS_TRIALS, PLAYABLE_CLASS_ORDER } from '../data/quests';
import { EquipmentSlot, EquippedGear, GameItem } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface ArmorStandModalProps {
  isOpen: boolean;
  standGear: EquippedGear;
  playerGear: EquippedGear;
  inventory: GameItem[];
  autoSpin: boolean;
  cameraOnStand: boolean;
  onEquipSlot: (slot: EquipmentSlot, item: GameItem | null) => void;
  onCopyFromPlayer: () => void;
  onClearAll: () => void;
  onRotateStep: () => void;
  onToggleAutoSpin: () => void;
  onToggleCameraTarget: () => void;
  onClose: () => void;
}

const ALL_SLOTS: EquipmentSlot[] = [
  'alas',
  'casco',
  'collar',
  'pechera',
  'guantes',
  'grebas',
  'botas',
  'anillo1',
  'anillo2',
  'arma1',
  'arma2',
];

function itemMatchesStandSlot(item: GameItem, slot: EquipmentSlot): boolean {
  if (item.itemType === 'skill_book') return false;
  if (item.slot === slot) return true;
  if (item.allowedSlots?.includes(slot)) return true;
  if ((slot === 'arma1' || slot === 'arma2') && (item.slot === 'arma1' || item.slot === 'arma2')) {
    return true;
  }
  if (
    (slot === 'anillo1' || slot === 'anillo2') &&
    (item.slot === 'anillo1' || item.slot === 'anillo2')
  ) {
    return true;
  }
  return false;
}

/** Complete Minecraft-style Creative catalog of every equippable item in Crónicas del Alba. */
const ALL_CREATIVE_GAME_ITEMS: GameItem[] = (() => {
  const seen = new Set<string>();
  const catalog: GameItem[] = [];
  const add = (item: GameItem | null | undefined) => {
    if (!item || item.itemType === 'skill_book') return;
    const key = `${item.id}_${item.visualStyle ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    catalog.push(item);
  };

  ALL_REENCARNACION_WINGS.forEach(add);
  ALL_ROYAL_CROWNS.forEach(add);
  add(GOLD_TRIMMED_SKULL_HOOD);
  add(RELIC_SENTINEL_HEART);
  FUTURISTIC_SHOP_OFFERS.forEach((offer) => add(offer.item));
  FULL_GEM_CLASS_WEAPONS.forEach(add);
  STARTER_INVENTORY_ITEMS.forEach(add);

  PLAYABLE_CLASS_ORDER.forEach((classId) => {
    add(CLASS_TRIALS[classId].weaponDrop);
  });

  CLASS_VENDOR_ORDER.forEach((classId) => {
    const vendor = CLASS_VENDOR_CATALOGS[classId];
    vendor.armorItems.forEach((offer) => add(offer.item));
    vendor.weaponItems.forEach((offer) => add(offer.item));
  });

  return catalog;
})();

export function ArmorStandModal({
  isOpen,
  standGear,
  playerGear,
  inventory,
  autoSpin,
  cameraOnStand,
  onEquipSlot,
  onCopyFromPlayer,
  onClearAll,
  onRotateStep,
  onToggleAutoSpin,
  onToggleCameraTarget,
  onClose,
}: ArmorStandModalProps) {
  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlot>('alas');
  const [catalogScope, setCatalogScope] = useState<'creative' | 'owned'>('creative');
  const [searchQuery, setSearchQuery] = useState('');

  const candidateItems = useMemo(() => {
    const seen = new Set<string>();
    const list: GameItem[] = [];
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const pushIfValid = (item: GameItem | null | undefined) => {
      if (!item || !itemMatchesStandSlot(item, selectedSlot)) return;
      if (normalizedQuery && !item.name.toLowerCase().includes(normalizedQuery)) return;
      const gemCount = item.socketedGems?.length ?? 0;
      const dedupeKey = `${item.id}_${item.visualStyle ?? ''}_g${gemCount}`;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);
      list.push(item);
    };

    // Always surface player's equipped/inventory items first (preserving custom gem sockets)
    Object.values(playerGear).forEach((item) => pushIfValid(item));
    inventory.forEach((item) => pushIfValid(item));

    if (catalogScope === 'creative') {
      ALL_CREATIVE_GAME_ITEMS.forEach((item) => pushIfValid(item));
    } else if (selectedSlot === 'alas') {
      ALL_REENCARNACION_WINGS.forEach((w) => pushIfValid(w));
    }
    return list;
  }, [catalogScope, inventory, playerGear, searchQuery, selectedSlot]);

  if (!isOpen) return null;

  const currentItem = standGear[selectedSlot];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/72 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Soporte de Armadura"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0e1422] border border-sky-300/45 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-700/70 flex items-center justify-between gap-2 bg-[#121a2d]">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-sky-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="truncate">Soporte de Armadura · Modo Creativo</span>
            </h2>
            <p className="text-[11px] text-slate-300/90 mt-0.5">
              Acceso libre a todos los objetos del juego para exhibir, fotografiar y grabar en el soporte.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar soporte de armadura"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Studio Quick Controls */}
        <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#0b101b] flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onToggleCameraTarget();
              if (!cameraOnStand) onClose();
            }}
            className={`px-2.5 py-1.5 rounded-lg border font-bold text-xs flex items-center gap-1.5 transition-colors ${
              cameraOnStand
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200'
                : 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{cameraOnStand ? 'Volver Cámara a Elid' : 'Cámara 3ª Persona al Soporte'}</span>
          </button>
          <button
            type="button"
            onClick={onCopyFromPlayer}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-slate-100 font-semibold text-xs flex items-center gap-1.5 transition-colors"
          >
            <Copy className="w-3.5 h-3.5 text-sky-300" />
            <span>Copiar de Elid</span>
          </button>
          <button
            type="button"
            onClick={onRotateStep}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-slate-100 font-semibold text-xs flex items-center gap-1.5 transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5 text-sky-300" />
            <span>Girar 45°</span>
          </button>
          <button
            type="button"
            onClick={onToggleAutoSpin}
            className={`px-2.5 py-1.5 rounded-lg border font-semibold text-xs flex items-center gap-1.5 transition-colors ${
              autoSpin
                ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-600/80 text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{autoSpin ? 'Giro 360°: ON' : 'Giro 360°: OFF'}</span>
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="ml-auto px-2.5 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 font-semibold text-xs flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Vaciar</span>
          </button>
        </div>

        {/* Body: Slots Grid + Creative Slot Picker */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 11 Equipment Slots */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Ranuras del Soporte (11)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ALL_SLOTS.map((slot) => {
                const item = standGear[slot];
                const isSelected = selectedSlot === slot;
                const rarity = item ? RARITY_META[item.rarity] : null;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setSelectedSlot(slot);
                      setSearchQuery('');
                    }}
                    className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-colors ${
                      isSelected
                        ? 'bg-sky-950/75 border-sky-300 ring-1 ring-sky-300/60'
                        : 'bg-[#12192a] hover:bg-[#172136] border-slate-700/70'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg border shrink-0 flex items-center justify-center ${
                        rarity
                          ? `${rarity.bgClass} ${rarity.borderClass}`
                          : 'bg-slate-900/90 border-slate-700/70'
                      }`}
                    >
                      {item ? (
                        <ItemIcon visualStyle={item.visualStyle} slot={item.slot} className="w-7 h-7" />
                      ) : (
                        <span className="text-[10px] text-slate-500 font-bold">—</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                        {SLOT_SHORT_LABELS[slot]}
                      </div>
                      <div
                        className={`text-xs font-bold truncate ${
                          rarity ? rarity.textClass : 'text-slate-500'
                        }`}
                      >
                        {item ? item.name : 'Vacío'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Creative / Owned Items for Selected Slot */}
          <div className="space-y-2.5 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300 truncate">
                {SLOT_LABELS[selectedSlot]} ({candidateItems.length})
              </div>
              {currentItem && (
                <button
                  type="button"
                  onClick={() => onEquipSlot(selectedSlot, null)}
                  className="px-2 py-0.5 rounded-md bg-rose-950/90 hover:bg-rose-900 border border-rose-400/50 text-[10px] font-bold text-rose-200 shrink-0"
                >
                  Quitar pieza
                </button>
              )}
            </div>

            {/* Creative Mode vs Owned Toggle + Search */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCatalogScope('creative')}
                className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                  catalogScope === 'creative'
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-[#12192a] text-slate-300 border-slate-700/70 hover:bg-[#19233a]'
                }`}
              >
                Todos (Creativo)
              </button>
              <button
                type="button"
                onClick={() => setCatalogScope('owned')}
                className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                  catalogScope === 'owned'
                    ? 'bg-sky-400 text-slate-950 border-sky-200'
                    : 'bg-[#12192a] text-slate-300 border-slate-700/70 hover:bg-[#19233a]'
                }`}
              >
                Mi Mochila
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Buscar en ${SLOT_LABELS[selectedSlot]}...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0b101b] border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>

            {candidateItems.length === 0 ? (
              <div className="rounded-xl border border-slate-700/70 bg-[#111827] p-4 text-center text-xs text-slate-400 leading-relaxed">
                No se encontraron objetos para <strong>{SLOT_LABELS[selectedSlot]}</strong> con ese filtro.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                {candidateItems.map((item) => {
                  const rarity = RARITY_META[item.rarity];
                  const isPlaced = currentItem?.id === item.id;
                  const gemCount = item.socketedGems?.length ?? 0;
                  return (
                    <button
                      key={`${item.id}_${item.visualStyle ?? ''}_g${gemCount}`}
                      type="button"
                      onClick={() => onEquipSlot(selectedSlot, isPlaced ? null : item)}
                      className={`w-full p-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                        isPlaced
                          ? 'bg-emerald-950/60 border-emerald-400/75'
                          : 'bg-[#12192a] hover:bg-[#19233a] border-slate-700/75'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg border shrink-0 flex items-center justify-center ${rarity.bgClass} ${rarity.borderClass}`}
                      >
                        <ItemIcon visualStyle={item.visualStyle} slot={item.slot} className="w-8 h-8" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-bold truncate ${rarity.textClass}`}>
                          {item.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {rarity.label}
                          {gemCount > 0 ? ` · ${gemCount} gemas` : ''}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-1 rounded-lg text-[10px] font-extrabold shrink-0 ${
                          isPlaced
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-sky-400/20 text-sky-200 border border-sky-400/40'
                        }`}
                      >
                        {isPlaced ? 'Puesto' : 'Colocar'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
