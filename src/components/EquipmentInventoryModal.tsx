import { useMemo, useState } from 'react';
import { BookOpen, Coins, Crown, Gem, Hammer, Lock, Shield, Sparkles, Trash2, X } from 'lucide-react';
import {
  GEM_CATALOG,
  GEM_TYPES_ORDERED,
  WEAPON_GLOW_MIN_LEVEL,
  formatGemBonus,
  getCombinedGemBadgeClass,
  getItemSocketedGems,
  getMaxSocketsForItem,
  getMaxTotalGemLevelForItem,
  getTotalGemLevel,
  getWeaponGlowProfile,
  isWeaponItem,
  parseGemPouchKey,
} from '../data/gems';
import {
  CHARACTER_CLASSES,
  RARITY_META,
  SLOT_LABELS,
  SLOT_SHORT_LABELS,
  formatWingEffects,
  getEffectiveRequiredClass,
  getItemEquipLockReason,
  getReencarnacionTier,
  isUniversalHeadgearStyle,
} from '../data/items';
import { getClassDisplayName, getSubclassDisplayName, isTrialLoanerWeapon } from '../data/quests';
import {
  CharacterClassId,
  EquipmentSlot,
  EquippedGear,
  GameItem,
  GemPouch,
  GemType,
  PermanentStats,
  PlayableClassId,
  SubclassId,
} from '../types/game';
import { ItemIcon } from './ItemIcon';

interface EquipmentInventoryModalProps {
  isOpen: boolean;
  gold: number;
  level?: number;
  gemPouch: GemPouch;
  equippedGear: EquippedGear;
  inventory: GameItem[];
  characterClass: CharacterClassId;
  subclass: SubclassId | null;
  completedClasses: PlayableClassId[];
  learnedSkillIds: string[];
  permanentStats: PermanentStats;
  totalStats: {
    hp: number;
    sp: number;
    atk: number;
    def: number;
    vel: number;
  };
  onClose: () => void;
  onEquipItem: (item: GameItem, targetSlot?: EquipmentSlot) => void;
  onLearnSkillBook: (item: GameItem) => void;
  onUnequipSlot: (slot: EquipmentSlot) => void;
  onUnequipAll: () => void;
  onOpenMerchantForge: () => void;
}

type InventoryFilter = 'todo' | 'armadura' | 'armas' | 'joyas' | 'gemas';

interface OwnedGemStack {
  key: string;
  type: GemType;
  level: number;
  qty: number;
}

type BackpackEntry =
  | { kind: 'item'; key: string; item: GameItem }
  | { kind: 'gem'; key: string; gem: OwnedGemStack };

type SelectionState =
  | {
      kind: 'item';
      item: GameItem;
      source: 'equipped' | 'inventory';
      equippedSlot?: EquipmentSlot;
    }
  | {
      kind: 'gem';
      gem: OwnedGemStack;
    };

const ARMOR_SLOTS: EquipmentSlot[] = ['alas', 'casco', 'pechera', 'guantes', 'grebas', 'botas'];
const JEWELRY_SLOTS: EquipmentSlot[] = ['collar', 'anillo1', 'anillo2'];

const RARITY_DARK_TEXT: Record<string, string> = {
  comun: 'text-stone-300',
  raro: 'text-sky-300',
  epico: 'text-violet-300',
  mitico: 'text-amber-300',
};

const RARITY_DARK_CELL: Record<string, string> = {
  comun: 'border-[#3e394d] bg-[#1c1a25] hover:bg-[#23202f]',
  raro: 'border-sky-500/55 bg-[#142030] hover:bg-[#19283c]',
  epico: 'border-violet-500/60 bg-[#1e1730] hover:bg-[#261d3d]',
  mitico: 'border-amber-400/70 bg-[#251d14] hover:bg-[#2f2418]',
};

const GEM_CELL_STYLES: Record<GemType, string> = {
  fuerza: 'border-rose-500/60 bg-[#27141a] hover:bg-[#321922]',
  agilidad: 'border-blue-500/60 bg-[#121d33] hover:bg-[#172642]',
  defensa: 'border-amber-500/60 bg-[#261e12] hover:bg-[#312617]',
  vitalidad: 'border-emerald-500/60 bg-[#122620] hover:bg-[#17322a]',
  espiritu: 'border-violet-500/60 bg-[#1e162e] hover:bg-[#271d3c]',
  velocidad_movimiento: 'border-cyan-400/65 bg-[#0f242e] hover:bg-[#14303d]',
  critico: 'border-pink-500/65 bg-[#291323] hover:bg-[#36182e]',
};

function GemCrystalIcon({ color, level }: { color: string; level: number }) {
  return (
    <svg viewBox="0 0 40 40" className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" aria-hidden="true">
      <polygon
        points="20,3 33,14 28,35 12,35 7,14"
        fill={color}
        stroke="#f8fafc"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <polygon points="20,3 27,14 20,35 13,14" fill="#ffffff" opacity="0.28" />
      <polygon points="20,3 33,14 27,14" fill="#ffffff" opacity="0.44" />
      <polygon points="7,14 13,14 12,35" fill="#000000" opacity="0.24" />
      {level >= WEAPON_GLOW_MIN_LEVEL && (
        <circle cx="20" cy="14" r="3.4" fill="#fffbeb" opacity="0.92" />
      )}
    </svg>
  );
}

export function EquipmentInventoryModal({
  isOpen,
  gold,
  level = 1,
  gemPouch,
  equippedGear,
  inventory,
  characterClass,
  subclass,
  completedClasses,
  learnedSkillIds,
  permanentStats,
  totalStats,
  onClose,
  onEquipItem,
  onLearnSkillBook,
  onUnequipSlot,
  onUnequipAll,
  onOpenMerchantForge,
}: EquipmentInventoryModalProps) {
  const [filter, setFilter] = useState<InventoryFilter>('todo');
  const [selection, setSelection] = useState<SelectionState | null>(null);
  const [showClassesPanel, setShowClassesPanel] = useState(false);

  const ownedGemStacks = useMemo<OwnedGemStack[]>(() => {
    const list: OwnedGemStack[] = [];
    Object.entries(gemPouch).forEach(([key, qty]) => {
      if (!qty || qty <= 0) return;
      const parsed = parseGemPouchKey(key);
      if (parsed) {
        list.push({ key, type: parsed.type, level: parsed.level, qty });
      }
    });
    list.sort((a, b) => {
      const order = GEM_TYPES_ORDERED.indexOf(a.type) - GEM_TYPES_ORDERED.indexOf(b.type);
      if (order !== 0) return order;
      return b.level - a.level;
    });
    return list;
  }, [gemPouch]);

  if (!isOpen) return null;

  const getItemLockReason = (item: GameItem): string | null => {
    const reqClass = getEffectiveRequiredClass(item);
    if (item.itemType === 'skill_book') {
      if (characterClass === 'sin_clase') return 'Elige una clase con Valerius';
      if (reqClass !== 'sin_clase' && reqClass !== characterClass) {
        return `Solo clase ${getClassDisplayName(reqClass)}`;
      }
      return null;
    }
    if (isTrialLoanerWeapon(item)) return null;
    if (item.slot === 'alas' || isUniversalHeadgearStyle(item.visualStyle)) return null;
    if (characterClass === 'sin_clase') {
      return 'Elige una clase con Valerius primero';
    }
    return getItemEquipLockReason(item, characterClass, subclass);
  };

  const filteredItems =
    filter === 'gemas'
      ? []
      : inventory.filter((item) => {
          if (filter === 'todo') return true;
          if (item.itemType === 'skill_book') return false;
          if (filter === 'armadura') return ARMOR_SLOTS.includes(item.slot);
          if (filter === 'joyas') return JEWELRY_SLOTS.includes(item.slot);
          return item.slot === 'arma1' || item.slot === 'arma2';
        });

  const backpackEntries: BackpackEntry[] = [
    ...filteredItems.map((item) => ({ kind: 'item' as const, key: `item_${item.id}`, item })),
    ...(filter === 'todo' || filter === 'gemas'
      ? ownedGemStacks.map((gem) => ({ kind: 'gem' as const, key: `gem_${gem.key}`, gem }))
      : []),
  ];

  const minGridCells = 16;
  const totalGridCells = Math.max(minGridCells, Math.ceil(backpackEntries.length / 4) * 4);
  const wingTier = getReencarnacionTier(equippedGear.alas);
  const wingStatusLabel =
    wingTier === 1
      ? 'Reencarnación 1 · Levitación'
      : wingTier === 2
        ? 'Reencarnación 2 · Levitación y aureola'
        : wingTier === 3
          ? 'Reencarnación 3 · Levitación, aureola y pentagrama'
          : 'En tierra';
  const hasAnyEquipped = (Object.values(equippedGear) as Array<GameItem | null>).some(Boolean);
  const totalGemsOwned = ownedGemStacks.reduce((sum, g) => sum + g.qty, 0);

  const renderPaperDollSlot = (slot: EquipmentSlot, isCoreSlot = false) => {
    const item = equippedGear[slot];
    const socketedGems = getItemSocketedGems(item);
    const totalGemLv = getTotalGemLevel(item);
    const isSelected =
      selection?.kind === 'item' &&
      selection.source === 'equipped' &&
      selection.equippedSlot === slot;

    return (
      <button
        key={slot}
        type="button"
        onClick={() => {
          setShowClassesPanel(false);
          if (item) {
            setSelection(
              isSelected
                ? null
                : { kind: 'item', item, source: 'equipped', equippedSlot: slot },
            );
          } else {
            setSelection(null);
            setFilter(
              JEWELRY_SLOTS.includes(slot)
                ? 'joyas'
                : slot === 'arma1' || slot === 'arma2'
                  ? 'armas'
                  : 'armadura',
            );
          }
        }}
        title={item ? `${item.name} (${SLOT_LABELS[slot]})` : `Ranura vacía: ${SLOT_LABELS[slot]}`}
        className={`relative flex flex-col items-center justify-center rounded-xl transition-all duration-150 active:scale-95 ${
          isCoreSlot
            ? 'w-[60px] h-[60px] sm:w-[66px] sm:h-[66px]'
            : 'w-[56px] h-[56px] sm:w-[62px] sm:h-[62px]'
        } border ${
          isSelected
            ? 'border-amber-400 ring-2 ring-amber-400/50 bg-[#2a2319]'
            : item
              ? RARITY_DARK_CELL[item.rarity]
              : 'border-[#332e40] bg-[#16141e]/90 hover:border-[#4b435e] hover:bg-[#1e1b29]'
        }`}
      >
        <ItemIcon
          visualStyle={item?.visualStyle}
          slot={slot}
          className={`w-8 h-8 sm:w-9 sm:h-9 ${item ? 'opacity-100' : 'opacity-25'}`}
        />
        {totalGemLv > 0 && (
          <span
            className={`absolute -top-1 -right-1 px-1 py-0.2 rounded border text-[8px] font-mono-num tabular-nums font-bold shadow ${getCombinedGemBadgeClass(socketedGems)}`}
          >
            Nv.{totalGemLv}
          </span>
        )}
        {socketedGems.length > 0 && (
          <span className="absolute top-0.5 left-0.5 flex flex-col gap-0.5">
            {socketedGems.map((g) => (
              <svg key={g.type} viewBox="0 0 8 8" className="w-1.5 h-1.5" aria-hidden="true">
                <circle
                  cx="4"
                  cy="4"
                  r="3.2"
                  fill={GEM_CATALOG[g.type].colorHex}
                  stroke="#0f172a"
                  strokeWidth="0.9"
                />
              </svg>
            ))}
          </span>
        )}
        <span className="text-[9px] font-semibold leading-none text-[#c7bed6] mt-0.5 truncate max-w-[52px]">
          {SLOT_SHORT_LABELS[slot]}
        </span>
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Inventario y Equipo de Elid"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] md:max-w-[800px] max-h-[92dvh] rounded-2xl border border-[#4a4159] bg-[#121117] bg-[radial-gradient(ellipse_at_top,#231e2e_0%,#121117_68%)] shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-[#f3efe6]"
      >
        {/* Forged Obsidian & Brass Title Bar with Character Gold */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#181620] border-b border-[#342e42] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-sm sm:text-base font-bold text-[#f3dca2] tracking-wide truncate">
              Inventario · Elid
            </span>
            <span className="text-xs text-[#9c93ad] hidden sm:inline whitespace-nowrap">
              · Nv. {level} · {getClassDisplayName(characterClass)}
              {subclass ? ` (${getSubclassDisplayName(subclass)})` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              title="Dinero disponible de Elid"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#221c12] border border-amber-400/45 text-amber-200 text-xs font-mono-num tabular-nums font-bold"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{gold.toLocaleString('es-ES')}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar inventario"
              className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center text-[#b7adc9] hover:text-amber-200 transition-colors"
            >
              <span className="w-8 h-8 rounded-lg bg-[#231f2e] border border-[#3e374e] flex items-center justify-center hover:border-amber-400/60">
                <X className="w-4 h-4 stroke-[2.4]" />
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-3.5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* GOTHIC RELIQUARY EQUIPMENT SECTION */}
          <section className="md:col-span-5 flex flex-col items-center space-y-3">
            <div className="relative w-full max-w-[286px] py-3.5 px-3 rounded-xl bg-[#16141e]/95 border border-[#312b3f] flex items-center justify-center overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-lg border border-amber-500/15"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-1/2 h-px bg-gradient-to-r from-transparent via-amber-400/20 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-6 left-1/2 w-px bg-gradient-to-b from-transparent via-amber-400/20 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-[156px] h-[156px] rounded-full border border-[#362f47]/80 bg-[radial-gradient(circle,rgba(217,155,56,0.08)_0%,rgba(18,17,23,0)_72%)]"
              />

              {/* 3x4 Spatial Equipment Grid (Armor + Weapons + Necklace + 2 Rings + Classes) */}
              <div className="relative z-10 grid grid-cols-3 gap-x-3.5 gap-y-2 place-items-center">
                {renderPaperDollSlot('alas')}
                {renderPaperDollSlot('casco', true)}
                {renderPaperDollSlot('collar')}

                {renderPaperDollSlot('arma1', true)}
                {renderPaperDollSlot('pechera', true)}
                {renderPaperDollSlot('arma2', true)}

                {renderPaperDollSlot('anillo1')}
                {renderPaperDollSlot('grebas')}
                {renderPaperDollSlot('anillo2')}

                {renderPaperDollSlot('guantes')}
                {renderPaperDollSlot('botas', true)}
                <button
                  type="button"
                  onClick={() => setShowClassesPanel((prev) => !prev)}
                  title="Ver árbol de clases"
                  className={`w-[56px] h-[56px] sm:w-[62px] sm:h-[62px] rounded-xl border flex flex-col items-center justify-center transition-all duration-150 active:scale-95 ${
                    showClassesPanel
                      ? 'bg-[#2a2319] border-amber-400 ring-2 ring-amber-400/40'
                      : 'bg-[#1a1824] border-[#39324a] hover:border-amber-400/50 hover:bg-[#221f2e]'
                  }`}
                >
                  <Shield className="w-5 h-5 text-amber-300/90" />
                  <span className="text-[9px] font-semibold text-[#c7bed6] mt-1 leading-none">
                    Clases
                  </span>
                </button>
              </div>
            </div>

            {/* Active Class & Status Strip */}
            <div className="w-full rounded-xl bg-[#181620] border border-[#302b3d] px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0 truncate">
                <span className="font-semibold text-amber-200">
                  {getClassDisplayName(characterClass)}
                </span>
                {subclass && (
                  <span className="text-sky-300 font-semibold">
                    {' '}
                    · {getSubclassDisplayName(subclass)}
                  </span>
                )}
                <span className="text-[#9e95b0]">
                  {' '}
                  · {wingStatusLabel}
                </span>
              </div>
              {hasAnyEquipped && (
                <button
                  type="button"
                  onClick={() => {
                    onUnequipAll();
                    setSelection(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-semibold shrink-0 flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Quitar todo</span>
                </button>
              )}
            </div>

            {/* Character Classes Drawer */}
            {showClassesPanel && (
              <div className="w-full rounded-xl bg-[#1a1824] border border-[#3d364d] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f3dca2]">
                    Clases de Elid
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowClassesPanel(false)}
                    className="text-[11px] font-medium text-amber-300 hover:text-amber-200"
                  >
                    Cerrar
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {CHARACTER_CLASSES.map((cls) => {
                    const isActive = characterClass === cls.id;
                    const isUnlocked =
                      cls.id === 'sin_clase' || completedClasses.includes(cls.id);
                    return (
                      <div
                        key={cls.id}
                        className={`rounded-lg px-2 py-1.5 border text-left ${
                          isActive
                            ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                            : isUnlocked
                              ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-200'
                              : 'bg-[#121117] border-[#2c2738] text-[#8d859e]'
                        }`}
                      >
                        <div className="text-[11px] font-semibold truncate">{cls.name}</div>
                        <div className="text-[9px] truncate">
                          {isActive ? 'Activa' : isUnlocked ? 'Desbloqueada' : 'Maestro NPC'}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {(permanentStats.hp > 0 ||
                  permanentStats.sp > 0 ||
                  permanentStats.atk > 0 ||
                  permanentStats.def > 0 ||
                  permanentStats.vel > 0) && (
                  <div className="text-[10px] font-mono-num tabular-nums text-emerald-300 pt-1 border-t border-[#2f2940]">
                    Bonos permanentes: +{permanentStats.hp} HP · +{permanentStats.sp} SP · +
                    {permanentStats.atk} ATQ · +{permanentStats.def} DEF · +{permanentStats.vel} VEL
                  </div>
                )}
              </div>
            )}
          </section>

          {/* DARK OBSIDIAN BACKPACK VAULT (EQUIPMENT + PURCHASED GEMS) */}
          <section className="md:col-span-7 flex flex-col space-y-3">
            {/* Category Filter Tabs */}
            <div className="grid grid-cols-5 gap-1 bg-[#181620] p-1 rounded-xl border border-[#302b3d]">
              {(
                [
                  ['todo', 'Todo'],
                  ['armadura', 'Armadura'],
                  ['armas', 'Armas'],
                  ['joyas', 'Joyas'],
                  ['gemas', `Gemas (${totalGemsOwned})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`min-h-[38px] px-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                    filter === key
                      ? 'bg-[#d99b38] text-[#14110b] shadow-sm'
                      : 'text-[#b5acc7] hover:bg-[#23202e] hover:text-[#f3efe6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Recessed Dark Slate 4x4+ Grid */}
            <div className="rounded-xl bg-[#0e0d13] border border-[#2f2a3d] p-2.5">
              {filter === 'gemas' && ownedGemStacks.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Gem className="w-7 h-7 text-[#6b6280] mx-auto" />
                  <p className="text-xs text-[#a59cb8]">
                    Aún no tienes gemas guardadas en tu mochila.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenMerchantForge}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#d99b38] hover:bg-[#e5aa47] text-[#14110b] text-xs font-bold transition-colors"
                  >
                    Comprar gemas al Comerciante
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: totalGridCells }).map((_, idx) => {
                    const entry = backpackEntries[idx];
                    if (!entry) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          aria-hidden="true"
                          className="aspect-square rounded-lg border border-[#221f2d] bg-[#15131c] flex items-center justify-center"
                        >
                          <span className="w-2 h-2 rotate-45 border border-[#322d42]" />
                        </div>
                      );
                    }

                    if (entry.kind === 'gem') {
                      const gem = entry.gem;
                      const meta = GEM_CATALOG[gem.type];
                      const isSelected =
                        selection?.kind === 'gem' && selection.gem.key === gem.key;

                      return (
                        <button
                          key={entry.key}
                          type="button"
                          onClick={() =>
                            setSelection(isSelected ? null : { kind: 'gem', gem })
                          }
                          title={`${meta.name} Nv.${gem.level} (x${gem.qty})`}
                          className={`aspect-square rounded-lg border p-1 flex flex-col items-center justify-center transition-all duration-150 active:scale-95 relative ${
                            isSelected
                              ? 'border-amber-400 ring-2 ring-amber-400/50 bg-[#2a2319]'
                              : GEM_CELL_STYLES[gem.type]
                          }`}
                        >
                          <GemCrystalIcon color={meta.colorHex} level={gem.level} />
                          <span
                            className={`absolute top-1 left-1 px-1 rounded border text-[8px] font-mono-num tabular-nums font-bold ${meta.badgeClass}`}
                          >
                            Nv.{gem.level}
                          </span>
                          <span className="absolute top-1 right-1 px-1 rounded bg-black/70 text-[9px] font-mono-num tabular-nums font-bold text-amber-200">
                            x{gem.qty}
                          </span>
                          <span className="text-[9px] font-semibold text-[#e6e0d4] truncate w-full text-center leading-tight mt-0.5">
                            {meta.shortName}
                          </span>
                        </button>
                      );
                    }

                    const item = entry.item;
                    const itemGems = getItemSocketedGems(item);
                    const itemTotalGemLv = getTotalGemLevel(item);
                    const isBook = item.itemType === 'skill_book';
                    const isLockedForClass = Boolean(getItemLockReason(item));
                    const isSelected =
                      selection?.kind === 'item' &&
                      selection.source === 'inventory' &&
                      selection.item.id === item.id;

                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() =>
                          setSelection(
                            isSelected ? null : { kind: 'item', item, source: 'inventory' },
                          )
                        }
                        title={item.name}
                        className={`aspect-square rounded-lg border p-1 flex flex-col items-center justify-center transition-all duration-150 active:scale-95 relative ${
                          isSelected
                            ? 'border-amber-400 ring-2 ring-amber-400/50 bg-[#2a2319]'
                            : RARITY_DARK_CELL[item.rarity]
                        }`}
                      >
                        <ItemIcon
                          visualStyle={item.visualStyle}
                          slot={item.slot}
                          className={`w-9 h-9 sm:w-10 sm:h-10 ${isLockedForClass ? 'opacity-60' : ''}`}
                        />
                        {isBook && (
                          <span className="absolute top-1 left-1 px-1 rounded bg-violet-600/90 border border-violet-300/60 text-[7px] font-bold text-white uppercase">
                            Libro
                          </span>
                        )}
                        {item.statPercentBonus && (
                          <span className="absolute top-1 right-1 px-1 rounded bg-amber-400 text-[#14110b] text-[8px] font-mono-num font-extrabold shadow">
                            +{item.statPercentBonus}%
                          </span>
                        )}
                        {isLockedForClass && !isBook && !item.statPercentBonus && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-950/90 border border-rose-400/70 flex items-center justify-center">
                            <Lock className="w-2.5 h-2.5 text-rose-300" />
                          </span>
                        )}
                        {itemTotalGemLv > 0 && (
                          <span
                            className={`absolute top-1 right-1 px-1 rounded border text-[8px] font-mono-num tabular-nums font-bold shadow ${getCombinedGemBadgeClass(itemGems)}`}
                          >
                            Nv.{itemTotalGemLv}
                          </span>
                        )}
                        {itemGems.length > 0 && (
                          <span className="absolute top-1 left-1 flex flex-col gap-0.5">
                            {itemGems.map((g) => (
                              <svg
                                key={g.type}
                                viewBox="0 0 8 8"
                                className="w-1.5 h-1.5"
                                aria-hidden="true"
                              >
                                <circle
                                  cx="4"
                                  cy="4"
                                  r="3.2"
                                  fill={GEM_CATALOG[g.type].colorHex}
                                  stroke="#0f172a"
                                  strokeWidth="0.9"
                                />
                              </svg>
                            ))}
                          </span>
                        )}
                        <span className="text-[9px] font-semibold text-[#e6e0d4] truncate w-full text-center leading-tight mt-0.5">
                          {isBook ? 'Habilidad' : item.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Pinned Selected Item / Gem Inspector */}
        <div className="px-3.5 py-2.5 bg-[#16141e] border-t border-[#312b3f] shrink-0">
          {selection?.kind === 'gem' ? (
            (() => {
              const gem = selection.gem;
              const meta = GEM_CATALOG[gem.type];
              const bonusText = formatGemBonus(gem.type, gem.level);
              return (
                <div className="rounded-xl bg-[#1d1a27] border border-[#3d354f] p-2.5 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-lg bg-[#121117] border border-[#3a334a] flex items-center justify-center shrink-0">
                      <GemCrystalIcon color={meta.colorHex} level={gem.level} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs sm:text-sm font-bold text-[#f6f1e6] truncate">
                          {meta.name} · Nv.{gem.level}
                        </h4>
                        <span className="text-[11px] font-mono-num tabular-nums font-semibold text-amber-300 shrink-0">
                          Cantidad: x{gem.qty}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-[11px] font-mono-num tabular-nums font-semibold text-cyan-300">
                        <span>
                          {bonusText} {meta.statLabel}
                        </span>
                        <span className="font-sans text-[#b8afc9]">
                          · Compatible: {meta.compatibleLabel}
                        </span>
                        {gem.level >= WEAPON_GLOW_MIN_LEVEL && (
                          <span className="font-sans text-amber-300">· Brillo en armas, collar y manillas</span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#aea5be] mt-0.5 line-clamp-2 leading-snug">
                        Combina 2 gemas del mismo nivel en la Forja hasta Nv.15 ({formatGemBonus(gem.type, 15)}) o engárzala en equipo compatible.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenMerchantForge}
                    className="w-full min-h-[44px] rounded-xl bg-[#d99b38] hover:bg-[#e5aa47] active:scale-[0.99] text-[#14110b] text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                  >
                    <Hammer className="w-4 h-4" />
                    <span>Combinar o Engarzar en la Forja</span>
                  </button>
                </div>
              );
            })()
          ) : selection?.kind === 'item' ? (
            (() => {
              const selGems = getItemSocketedGems(selection.item);
              const selTotalGemLv = getTotalGemLevel(selection.item);
              const selGlow = isWeaponItem(selection.item)
                ? getWeaponGlowProfile(selGems)
                : null;
              const selIsBook = selection.item.itemType === 'skill_book';
              const selBookAlreadyLearned = Boolean(
                selIsBook &&
                  selection.item.teachesSkillId &&
                  learnedSkillIds.includes(selection.item.teachesSkillId),
              );
              const selLockReason =
                selection.source === 'inventory' ? getItemLockReason(selection.item) : null;
              return (
            <div className="rounded-xl bg-[#1d1a27] border border-[#3d354f] p-2.5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-lg bg-[#121117] border border-[#3a334a] flex items-center justify-center shrink-0">
                  <ItemIcon
                    visualStyle={selection.item.visualStyle}
                    slot={selection.item.slot}
                    className="w-8 h-8"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-bold text-[#f6f1e6] truncate">
                      {selection.item.name}
                    </h4>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        RARITY_DARK_TEXT[selection.item.rarity]
                      }`}
                    >
                      {RARITY_META[selection.item.rarity].label} ·{' '}
                      {selIsBook ? 'Libro' : SLOT_SHORT_LABELS[selection.item.slot]}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-[11px] font-mono-num tabular-nums font-semibold text-amber-300">
                    {selection.item.statPercentBonus ? (
                      <span className="inline-flex items-center gap-1 text-amber-200 font-sans font-bold">
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        +{selection.item.statPercentBonus}% a TODAS tus estadísticas (HP, SP, ATQ, DEF, VEL y Crít)
                      </span>
                    ) : null}
                    {selection.item.stats.hp ? <span>+{selection.item.stats.hp} HP</span> : null}
                    {selection.item.stats.sp ? <span>+{selection.item.stats.sp} SP</span> : null}
                    {selection.item.stats.atk ? <span>+{selection.item.stats.atk} ATQ</span> : null}
                    {selection.item.stats.def ? <span>+{selection.item.stats.def} DEF</span> : null}
                    {selection.item.stats.vel ? <span>+{selection.item.stats.vel} VEL</span> : null}
                    {selection.item.stats.moveSpeed ? (
                      <span className="text-cyan-300">+{selection.item.stats.moveSpeed}% Vel.Mov</span>
                    ) : null}
                    {selection.item.stats.critPct ? (
                      <span className="text-pink-300">+{selection.item.stats.critPct}% Crít</span>
                    ) : null}
                    {selection.item.effects && selection.item.effects.length > 0 && (
                      <span className="font-sans text-fuchsia-300 inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        {formatWingEffects(selection.item.effects)}
                      </span>
                    )}
                  </div>
                  {selLockReason && (
                    <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-rose-300 bg-rose-950/60 border border-rose-500/40 px-2 py-0.5 rounded-md">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>{selLockReason}</span>
                    </div>
                  )}
                  {selGems.length > 0 && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span
                        className={`px-1.5 py-0.5 rounded border font-mono-num tabular-nums font-bold ${getCombinedGemBadgeClass(selGems)}`}
                      >
                        Gemas Nv.{selTotalGemLv}/{getMaxTotalGemLevelForItem(selection.item)} ({selGems.length}/{getMaxSocketsForItem(selection.item)})
                      </span>
                      {selGems.map((g) => (
                        <span
                          key={g.type}
                          className="inline-flex items-center gap-1 text-cyan-200 font-semibold"
                        >
                          <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                            <circle
                              cx="5"
                              cy="5"
                              r="4"
                              fill={GEM_CATALOG[g.type].colorHex}
                              stroke="#ffffff"
                              strokeWidth="1"
                            />
                          </svg>
                          {GEM_CATALOG[g.type].shortName} Nv.{g.level} ({formatGemBonus(g.type, g.level)})
                        </span>
                      ))}
                      {selGlow?.hasGlow && (
                        <span className="inline-flex items-center gap-1 text-amber-200 font-semibold">
                          <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                            <circle
                              cx="5"
                              cy="5"
                              r="4"
                              fill={selGlow.blendedCssHex}
                              stroke="#ffffff"
                              strokeWidth="1"
                            />
                          </svg>
                          {selGlow.tierLabel} · {selGlow.colorSummaryLabel}
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-[11px] text-[#aea5be] mt-0.5 line-clamp-2 leading-snug">
                    {selection.item.description}
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                {selIsBook ? (
                  <button
                    type="button"
                    disabled={selBookAlreadyLearned}
                    onClick={() => {
                      onLearnSkillBook(selection.item);
                      setSelection(null);
                    }}
                    className={`w-full min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      selBookAlreadyLearned
                        ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 cursor-default'
                        : selLockReason
                          ? 'bg-rose-950/60 border border-rose-500/50 text-rose-200'
                          : 'bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-400 hover:to-fuchsia-400 active:scale-[0.99] text-white shadow-lg'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>
                      {selBookAlreadyLearned
                        ? 'Habilidad ya aprendida'
                        : selLockReason ?? 'Equipar Libro · Aprender Habilidad'}
                    </span>
                  </button>
                ) : selection.source === 'equipped' && selection.equippedSlot ? (
                  <button
                    type="button"
                    onClick={() => {
                      onUnequipSlot(selection.equippedSlot!);
                      setSelection(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-rose-700 hover:bg-rose-600 active:scale-[0.99] text-white text-xs font-bold transition-all"
                  >
                    Quitar de {SLOT_SHORT_LABELS[selection.equippedSlot]}
                  </button>
                ) : selection.item.allowedSlots &&
                  selection.item.allowedSlots.length > 1 &&
                  (selection.item.allowedSlots.includes('anillo1') ||
                    subclass === 'caballero_dual') ? (
                  <>
                    {selection.item.allowedSlots.map((allowedSlot, idx) => (
                      <button
                        key={allowedSlot}
                        type="button"
                        onClick={() => {
                          onEquipItem(selection.item, allowedSlot);
                          setSelection(null);
                        }}
                        className={`flex-1 min-h-[44px] rounded-xl active:scale-[0.99] text-xs font-bold transition-all ${
                          selLockReason
                            ? 'bg-rose-950/60 border border-rose-500/50 text-rose-200'
                            : idx === 0
                              ? 'bg-[#d99b38] hover:bg-[#e5aa47] text-[#14110b]'
                              : 'bg-[#2a2538] hover:bg-[#363047] border border-amber-400/40 text-amber-200'
                        }`}
                      >
                        {selLockReason ? selLockReason : `Equipar ${SLOT_SHORT_LABELS[allowedSlot]}`}
                      </button>
                    ))}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onEquipItem(selection.item);
                      setSelection(null);
                    }}
                    className={`w-full min-h-[44px] rounded-xl active:scale-[0.99] text-xs font-bold transition-all ${
                      selLockReason
                        ? 'bg-rose-950/60 border border-rose-500/50 text-rose-200'
                        : 'bg-[#d99b38] hover:bg-[#e5aa47] text-[#14110b]'
                    }`}
                  >
                    {selLockReason ? selLockReason : `Equipar ${selection.item.name}`}
                  </button>
                )}
              </div>
            </div>
              );
            })()
          ) : (
            <div className="text-[11px] text-[#9f96b0] text-center py-1">
              Toca cualquier objeto o gema de la mochila para ver sus detalles, o una ranura arriba para quitarlo.
            </div>
          )}
        </div>

        {/* Bottom Gold & Stats Summary Bar */}
        <div className="px-4 py-2.5 bg-[#111016] border-t border-[#2d283a] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1d1810] border border-amber-400/40 text-amber-200 text-xs font-mono-num tabular-nums font-bold shrink-0">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>Oro: {gold.toLocaleString('es-ES')}</span>
          </div>
          <div className="flex-1 min-w-[210px] bg-[#181620] border border-[#2f2a3d] rounded-lg px-3 py-1.5 flex items-center justify-around text-[11px] font-mono-num tabular-nums font-semibold text-[#ece6da]">
            <span>HP {totalStats.hp}</span>
            <span>SP {totalStats.sp}</span>
            <span>ATQ {totalStats.atk}</span>
            <span>DEF {totalStats.def}</span>
            <span className="text-amber-300">VEL {totalStats.vel}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
