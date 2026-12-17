import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Coins,
  Flame,
  Gem,
  Hammer,
  Info,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  GEM_CATALOG,
  GEM_TYPES_ORDERED,
  MAX_GEM_LEVEL,
  MAX_RANGED_EXCEPTION_SOCKETS,
  MAX_RANGED_EXCEPTION_TOTAL_GEM_LEVEL,
  MAX_SOCKETS_PER_ITEM,
  MAX_TOTAL_GEM_LEVEL,
  WEAPON_GLOW_MIN_LEVEL,
  formatGemBonus,
  getCombinedGemBadgeClass,
  getCompatibleGemTypesForItem,
  getGemPouchKey,
  getItemSocketedGems,
  getMaxSocketsForItem,
  getMaxTotalGemLevelForItem,
  getTotalGemLevel,
  getTotalOwnedGemsCount,
  getWeaponGlowProfile,
  isGemCompatibleWithItem,
  isItemSocketable,
  isRangedExceptionWeapon,
  isWeaponItem,
  parseGemPouchKey,
} from '../data/gems';
import { SLOT_SHORT_LABELS } from '../data/items';
import { EquipmentSlot, EquippedGear, GameItem, GemPouch, GemType } from '../types/game';
import { ItemIcon } from './ItemIcon';

export type CombineMode = 'one' | 'all' | 'max';

interface MerchantModalProps {
  isOpen: boolean;
  gold: number;
  gemPouch: GemPouch;
  equippedGear: EquippedGear;
  inventory: GameItem[];
  onClose: () => void;
  onBuyGem: (type: GemType, quantity: number) => void;
  onCombineGem: (type: GemType, level: number, mode: CombineMode, perfectBonus?: boolean) => void;
  onSocketGem: (
    itemId: string,
    source: 'equipped' | 'inventory',
    equippedSlot: EquipmentSlot | undefined,
    gemType: GemType,
    gemLevel: number,
  ) => void;
  onUnsocketGem: (
    itemId: string,
    source: 'equipped' | 'inventory',
    equippedSlot: EquipmentSlot | undefined,
    gemType?: GemType,
  ) => void;
}

interface SocketableEntry {
  key: string;
  item: GameItem;
  source: 'equipped' | 'inventory';
  equippedSlot?: EquipmentSlot;
}

function GemCrystalSvg({ color, level, sizeClass = 'w-8 h-8' }: { color: string; level?: number; sizeClass?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={`${sizeClass} shrink-0`} aria-hidden="true">
      <polygon
        points="20,3 33,14 28,35 12,35 7,14"
        fill={color}
        stroke="#ffffff"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon points="20,3 27,14 20,35 13,14" fill="#ffffff" opacity="0.28" />
      <polygon points="20,3 33,14 27,14" fill="#ffffff" opacity="0.45" />
      <polygon points="7,14 13,14 12,35" fill="#000000" opacity="0.22" />
      {level && level >= WEAPON_GLOW_MIN_LEVEL && (
        <circle cx="20" cy="14" r="3.4" fill="#fffbeb" opacity="0.92" />
      )}
    </svg>
  );
}

const SWEET_SPOT_MIN = 38;
const SWEET_SPOT_MAX = 62;

export function MerchantModal({
  isOpen,
  gold,
  gemPouch,
  equippedGear,
  inventory,
  onClose,
  onBuyGem,
  onCombineGem,
  onSocketGem,
  onUnsocketGem,
}: MerchantModalProps) {
  const [mainSection, setMainSection] = useState<'ventas' | 'forja'>('ventas');
  const [forgeSubTab, setForgeSubTab] = useState<'combinar' | 'engarzar'>('combinar');
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Per-gem unit buy quantities (default 1 each)
  const [buyQuantities, setBuyQuantities] = useState<Partial<Record<GemType, number>>>({});

  // Interactive Forge Crucible selection & Golden Anvil Calibration Bar
  const [selectedForgeKey, setSelectedForgeKey] = useState<string | null>(null);
  const [anvilCursor, setAnvilCursor] = useState<number>(50);
  const [forgeFlash, setForgeFlash] = useState<'none' | 'normal' | 'perfect'>('none');
  const anvilCursorRef = useRef<number>(50);
  const anvilDirRef = useRef<number>(1);
  const flashTimeoutRef = useRef<number | null>(null);

  const ownedGems = useMemo(() => {
    const list: Array<{ type: GemType; level: number; qty: number }> = [];
    Object.entries(gemPouch).forEach(([key, qty]) => {
      if (!qty || qty <= 0) return;
      const parsed = parseGemPouchKey(key);
      if (parsed) {
        list.push({ type: parsed.type, level: parsed.level, qty });
      }
    });
    list.sort((a, b) => {
      const typeOrder =
        GEM_TYPES_ORDERED.indexOf(a.type) - GEM_TYPES_ORDERED.indexOf(b.type);
      if (typeOrder !== 0) return typeOrder;
      return b.level - a.level;
    });
    return list;
  }, [gemPouch]);

  const activeForgeStack = useMemo(() => {
    if (ownedGems.length === 0) return null;
    if (selectedForgeKey) {
      const found = ownedGems.find((g) => `${g.type}_${g.level}` === selectedForgeKey);
      if (found) return found;
    }
    // Prefer first fusible stack (qty >= 2 and level < MAX_GEM_LEVEL)
    return (
      ownedGems.find((g) => g.qty >= 2 && g.level < MAX_GEM_LEVEL) ??
      ownedGems[0]
    );
  }, [ownedGems, selectedForgeKey]);

  const canStrikeCrucible = Boolean(
    activeForgeStack &&
      activeForgeStack.level < MAX_GEM_LEVEL &&
      activeForgeStack.qty >= 2,
  );

  // Smooth sweeping Golden Anvil Calibration Bar while crucible is active & fusible
  useEffect(() => {
    if (!isOpen || mainSection !== 'forja' || forgeSubTab !== 'combinar' || !canStrikeCrucible) {
      return;
    }
    let rafId = 0;
    let lastTime = performance.now();
    // Higher gem levels sweep slightly faster for tactile forge rhythm
    const speed = 78 + (activeForgeStack ? activeForgeStack.level * 4.5 : 0);

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      let next = anvilCursorRef.current + anvilDirRef.current * speed * dt;
      if (next >= 98) {
        next = 98;
        anvilDirRef.current = -1;
      } else if (next <= 2) {
        next = 2;
        anvilDirRef.current = 1;
      }
      anvilCursorRef.current = next;
      setAnvilCursor(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, mainSection, forgeSubTab, canStrikeCrucible, activeForgeStack]);

  useEffect(() => {
    return () => {
      if (flashTimeoutRef.current !== null) {
        window.clearTimeout(flashTimeoutRef.current);
      }
    };
  }, []);

  const socketableItems = useMemo<SocketableEntry[]>(() => {
    const entries: SocketableEntry[] = [];
    (Object.entries(equippedGear) as Array<[EquipmentSlot, GameItem | null]>).forEach(
      ([slot, item]) => {
        if (item && isItemSocketable(item)) {
          entries.push({
            key: `eq_${slot}_${item.id}`,
            item,
            source: 'equipped',
            equippedSlot: slot,
          });
        }
      },
    );
    inventory.forEach((item) => {
      if (isItemSocketable(item)) {
        entries.push({
          key: `inv_${item.id}`,
          item,
          source: 'inventory',
        });
      }
    });
    return entries;
  }, [equippedGear, inventory]);

  if (!isOpen) return null;

  const totalGemsCount = getTotalOwnedGemsCount(gemPouch);
  const activeEntry =
    socketableItems.find((e) => e.key === selectedItemKey) ?? socketableItems[0] ?? null;

  const compatibleOwnedGems = activeEntry
    ? ownedGems.filter((g) => isGemCompatibleWithItem(g.type, activeEntry.item))
    : [];

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
  };

  const setGemBuyQty = (type: GemType, nextQty: number) => {
    const clamped = Math.max(1, Math.min(9999, Math.floor(nextQty) || 1));
    setBuyQuantities((prev) => ({ ...prev, [type]: clamped }));
  };

  const triggerForgeStrike = () => {
    if (!activeForgeStack || !canStrikeCrucible) return;
    const pos = anvilCursorRef.current;
    const isPerfect = pos >= SWEET_SPOT_MIN && pos <= SWEET_SPOT_MAX;
    const meta = GEM_CATALOG[activeForgeStack.type];
    const nextLv = activeForgeStack.level + 1;
    const nextBonus = formatGemBonus(activeForgeStack.type, nextLv);

    onCombineGem(activeForgeStack.type, activeForgeStack.level, 'one', isPerfect);

    if (flashTimeoutRef.current !== null) {
      window.clearTimeout(flashTimeoutRef.current);
    }
    setForgeFlash(isPerfect ? 'perfect' : 'normal');
    flashTimeoutRef.current = window.setTimeout(() => {
      setForgeFlash('none');
    }, 520);

    if (isPerfect) {
      showNotice(
        `¡FORJA PERFECTA! 2x ${meta.shortName} Nv.${activeForgeStack.level} → 1x Nv.${nextLv} (${nextBonus}) + ¡1 Gema Nv.1 GRATIS!`,
      );
    } else {
      showNotice(
        `Forjaste 2x ${meta.shortName} Nv.${activeForgeStack.level} → 1x Nv.${nextLv} (${nextBonus}). ¡Apunta al centro dorado para bonus!`,
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Comerciante y Forja de Gemas"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] md:max-w-[840px] max-h-[92dvh] rounded-2xl border-2 border-cyan-400/70 bg-[#0d1626] shadow-[0_24px_60px_rgba(2,10,24,0.88)] flex flex-col overflow-hidden text-slate-100"
      >
        {/* Top Merchant Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#10253f] via-[#132f4f] to-[#0f2238] border-b border-cyan-400/40 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-300/60 flex items-center justify-center shrink-0">
              <Gem className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-cyan-100 truncate">
                Comerciante & Forja de Gemas
              </h2>
              <p className="text-[11px] text-cyan-200/80 truncate">
                Compra por unidad · Crisol de yunque interactivo · Engarce 3D
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-2.5 py-1 rounded-lg bg-[#091220] border border-amber-400/50 flex items-center gap-1.5 text-xs font-mono-num tabular-nums font-bold text-amber-300">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{gold.toLocaleString('es-ES')}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar comerciante"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2 MAIN SECTIONS: 1. Ventas | 2. Forja de Gemas */}
        <div className="px-3.5 pt-3 pb-2 bg-[#0b1322] border-b border-slate-800 shrink-0 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMainSection('ventas');
                setStatusNotice(null);
              }}
              className={`min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                mainSection === 'ventas'
                  ? 'bg-cyan-500 text-slate-950 border-cyan-200 shadow-lg'
                  : 'bg-[#121f35] text-slate-200 border-slate-700 hover:bg-[#192b47]'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>1. Tienda por Unidad</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMainSection('forja');
                setStatusNotice(null);
              }}
              className={`min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                mainSection === 'forja'
                  ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg'
                  : 'bg-[#121f35] text-slate-200 border-slate-700 hover:bg-[#192b47]'
              }`}
            >
              <Hammer className="w-4 h-4" />
              <span>2. Forja ({totalGemsCount.toLocaleString('es-ES')})</span>
            </button>
          </div>

          {mainSection === 'forja' && (
            <div className="grid grid-cols-2 gap-2 bg-[#070d18] p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setForgeSubTab('combinar');
                  setStatusNotice(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  forgeSubTab === 'combinar'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-300 hover:bg-slate-800/80'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Crisol de Fusión (Nv. 1–15)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgeSubTab('engarzar');
                  setStatusNotice(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  forgeSubTab === 'engarzar'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-300 hover:bg-slate-800/80'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Engarzar en Equipo</span>
              </button>
            </div>
          )}

          {statusNotice && (
            <div className="px-3 py-2 rounded-lg bg-cyan-950/90 border border-cyan-400/50 text-xs text-cyan-100 flex items-center justify-between gap-2">
              <span>{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="text-cyan-300 hover:text-white text-[11px] font-bold shrink-0 px-1.5 py-0.5"
              >
                OK
              </button>
            </div>
          )}
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-3.5 space-y-3">
          {/* =============================================================== */}
          {/* SECTION 1: VENTAS POR UNIDAD CON SELECTOR DE CANTIDAD           */}
          {/* =============================================================== */}
          {mainSection === 'ventas' && (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-[#111e33] border border-cyan-500/30 px-3 py-2 text-xs text-slate-300 flex items-start gap-2">
                <Info className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                <span>
                  Todas las gemas se venden <strong className="text-cyan-200">por unidad</strong> (Nv. 1 ·{' '}
                  <strong className="text-amber-300">+5</strong>). Elige cuántas llevar y fúndelas en el{' '}
                  <strong className="text-amber-200">Crisol de Forja</strong> hasta Nv. 15.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {GEM_TYPES_ORDERED.map((type) => {
                  const meta = GEM_CATALOG[type];
                  const ownedLv1 = gemPouch[getGemPouchKey(type, 1)] ?? 0;
                  const qty = buyQuantities[type] ?? 1;
                  const totalCost = qty * meta.priceLv1;
                  const canAfford = gold >= totalCost;
                  const maxAffordable = Math.max(1, Math.min(9999, Math.floor(gold / meta.priceLv1)));

                  return (
                    <div
                      key={type}
                      className="rounded-xl bg-[#111c30] border border-slate-700/90 p-3 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="w-11 h-11 rounded-xl bg-[#091220] border border-slate-700 flex items-center justify-center shrink-0">
                          <GemCrystalSvg color={meta.colorHex} level={1} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-white truncate">{meta.name}</h3>
                            <span className="font-mono-num tabular-nums text-[11px] font-bold text-amber-300 shrink-0">
                              {meta.priceLv1} Oro / u.
                            </span>
                          </div>
                          <div className="text-[11px] text-cyan-300 font-semibold">
                            {meta.statLabel} ({formatGemBonus(type, 1)} Nv.1)
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Uso: {meta.compatibleLabel}
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            En bolsa Nv. 1:{' '}
                            <span className="font-mono-num tabular-nums font-bold text-emerald-300">
                              {ownedLv1.toLocaleString('es-ES')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Unit quantity stepper + direct input + quick adjust */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Restar ${meta.name}`}
                            onClick={() => setGemBuyQty(type, qty - 1)}
                            disabled={qty <= 1}
                            className="min-w-[40px] min-h-[40px] rounded-lg bg-[#091220] border border-slate-700 hover:border-cyan-400/60 disabled:opacity-40 flex items-center justify-center text-slate-200"
                          >
                            <Minus className="w-4 h-4" />
                          </button>

                          <input
                            type="number"
                            min={1}
                            max={9999}
                            value={qty}
                            aria-label={`Cantidad de ${meta.name}`}
                            onChange={(e) => setGemBuyQty(type, Number(e.target.value))}
                            className="w-full min-h-[40px] rounded-lg bg-[#08101e] border border-slate-700 text-center font-mono-num tabular-nums text-sm font-bold text-white focus:outline-none focus:border-cyan-400"
                          />

                          <button
                            type="button"
                            aria-label={`Sumar ${meta.name}`}
                            onClick={() => setGemBuyQty(type, qty + 1)}
                            className="min-w-[40px] min-h-[40px] rounded-lg bg-[#091220] border border-slate-700 hover:border-cyan-400/60 flex items-center justify-center text-slate-200"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            { label: '1', value: 1 },
                            { label: '+10', value: qty + 10 },
                            { label: '+50', value: qty + 50 },
                            { label: 'Máx', value: maxAffordable },
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => setGemBuyQty(type, preset.value)}
                              className="min-h-[32px] rounded-lg bg-[#0b1526] hover:bg-[#142542] border border-slate-700/80 text-[11px] font-mono-num font-bold text-slate-200 transition-colors"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            onBuyGem(type, qty);
                            showNotice(
                              `Compraste ${qty.toLocaleString('es-ES')}x ${meta.name} Nv. 1 por ${totalCost.toLocaleString('es-ES')} Oro.`,
                            );
                          }}
                          className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-bold border transition-transform active:scale-[0.98] flex items-center justify-between gap-2 ${
                            canAfford
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-200 shadow'
                              : 'bg-slate-800/75 text-slate-500 border-slate-700 cursor-not-allowed'
                          }`}
                        >
                          <span>
                            Comprar {qty.toLocaleString('es-ES')}{' '}
                            {qty === 1 ? 'unidad' : 'unidades'}
                          </span>
                          <span className="font-mono-num tabular-nums inline-flex items-center gap-1">
                            <Coins className="w-3.5 h-3.5" />
                            {totalCost.toLocaleString('es-ES')}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* SECTION 2A: CRISOL DE FORJA INTERACTIVO + YUNQUE DORADO         */}
          {/* =============================================================== */}
          {mainSection === 'forja' && forgeSubTab === 'combinar' && (
            <div className="space-y-3">
              {ownedGems.length === 0 ? (
                <div className="rounded-xl bg-[#101a2c] border border-slate-800 p-6 text-center space-y-2.5">
                  <Gem className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="text-sm font-semibold text-slate-300">
                    Aún no tienes gemas en tu bolsa.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMainSection('ventas')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold"
                  >
                    Ir a Tienda de Gemas
                  </button>
                </div>
              ) : (
                <>
                  {/* Interactive 2-Slot Forge Crucible */}
                  {activeForgeStack && (() => {
                    const meta = GEM_CATALOG[activeForgeStack.type];
                    const isMax = activeForgeStack.level >= MAX_GEM_LEVEL;
                    const pairs = Math.floor(activeForgeStack.qty / 2);
                    const nextLv = Math.min(MAX_GEM_LEVEL, activeForgeStack.level + 1);
                    const curBonus = formatGemBonus(activeForgeStack.type, activeForgeStack.level);
                    const nextBonus = formatGemBonus(activeForgeStack.type, nextLv);
                    const inSweetSpot =
                      anvilCursor >= SWEET_SPOT_MIN && anvilCursor <= SWEET_SPOT_MAX;
                    const canCascadeType = ownedGems.some(
                      (g) => g.type === activeForgeStack.type && g.level < MAX_GEM_LEVEL && g.qty >= 2,
                    );

                    return (
                      <div
                        className={`rounded-2xl border-2 p-3.5 space-y-3 transition-colors ${
                          forgeFlash === 'perfect'
                            ? 'bg-[#2a2210] border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.35)]'
                            : forgeFlash === 'normal'
                              ? 'bg-[#1a1838] border-violet-300'
                              : 'bg-[#11192e] border-violet-500/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div>
                            <div className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
                              Crisol de Forja Interactivo
                            </div>
                            <h3 className="text-sm sm:text-base font-bold text-white">
                              {meta.name} · Nv. {activeForgeStack.level} ({curBonus})
                            </h3>
                          </div>
                          <div className="font-mono-num tabular-nums text-xs font-bold text-emerald-300 bg-[#08101e] px-2.5 py-1 rounded-lg border border-slate-700">
                            Disponibles: x{activeForgeStack.qty.toLocaleString('es-ES')}
                          </div>
                        </div>

                        {/* Visual 2-Slot Crucible -> Result */}
                        <div className="grid grid-cols-[1fr_auto_1fr_auto_1.2fr] items-center gap-1.5 sm:gap-2 bg-[#08101f] rounded-xl border border-slate-800 p-2.5">
                          <div className="rounded-lg bg-[#101c33] border border-slate-700 p-2 flex flex-col items-center text-center">
                            <GemCrystalSvg
                              color={meta.colorHex}
                              level={activeForgeStack.level}
                              sizeClass="w-8 h-8"
                            />
                            <span className="text-[10px] font-mono-num font-bold text-slate-200 mt-1">
                              Nv. {activeForgeStack.level}
                            </span>
                          </div>

                          <Plus className="w-4 h-4 text-slate-400 shrink-0" />

                          <div
                            className={`rounded-lg border p-2 flex flex-col items-center text-center ${
                              activeForgeStack.qty >= 2
                                ? 'bg-[#101c33] border-slate-700'
                                : 'bg-[#0b1220] border-dashed border-slate-700 opacity-45'
                            }`}
                          >
                            <GemCrystalSvg
                              color={meta.colorHex}
                              level={activeForgeStack.level}
                              sizeClass="w-8 h-8"
                            />
                            <span className="text-[10px] font-mono-num font-bold text-slate-200 mt-1">
                              {activeForgeStack.qty >= 2 ? `Nv. ${activeForgeStack.level}` : 'Falta 1'}
                            </span>
                          </div>

                          <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" />

                          <div
                            className={`rounded-lg border p-2 flex flex-col items-center text-center ${
                              isMax
                                ? 'bg-amber-950/50 border-amber-400/70'
                                : 'bg-violet-950/60 border-violet-400/70'
                            }`}
                          >
                            <GemCrystalSvg
                              color={meta.colorHex}
                              level={nextLv}
                              sizeClass="w-9 h-9"
                            />
                            <span className="text-[11px] font-mono-num font-extrabold text-amber-200 mt-0.5">
                              {isMax ? 'MÁXIMO' : `Nv. ${nextLv} (${nextBonus})`}
                            </span>
                          </div>
                        </div>

                        {/* Nv. 1 -> Nv. 15 Visual Progression Track */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span>Progresión de Gema (Nv. 1 → Nv. 15)</span>
                            <span className="text-amber-300 font-semibold">
                              Nv. {WEAPON_GLOW_MIN_LEVEL}+ activa brillo 3D en arma
                            </span>
                          </div>
                          <div className="grid grid-cols-15 gap-0.5">
                            {Array.from({ length: MAX_GEM_LEVEL }, (_, i) => {
                              const lv = i + 1;
                              const isCurrent = lv === activeForgeStack.level;
                              const isTarget = !isMax && lv === nextLv;
                              const isGlowThreshold = lv === WEAPON_GLOW_MIN_LEVEL;
                              return (
                                <div
                                  key={lv}
                                  title={`Nivel ${lv}`}
                                  className={`h-2 rounded-sm ${
                                    isCurrent
                                      ? 'bg-cyan-400'
                                      : isTarget
                                        ? 'bg-amber-400'
                                        : lv < activeForgeStack.level
                                          ? 'bg-violet-500/70'
                                          : isGlowThreshold
                                            ? 'bg-amber-700/70'
                                            : 'bg-slate-800'
                                  }`}
                                />
                              );
                            })}
                          </div>
                        </div>

                        {/* Golden Anvil Calibration Bar + Strike Button */}
                        {!isMax ? (
                          <div className="space-y-2.5 pt-1">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-amber-200 flex items-center gap-1">
                                  <Hammer className="w-3.5 h-3.5 text-amber-300" />
                                  Yunque de Calibración
                                </span>
                                <span
                                  className={`text-[11px] font-bold ${
                                    inSweetSpot && canStrikeCrucible
                                      ? 'text-amber-300'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  Zona Dorada = +1 Gema Nv.1 GRATIS
                                </span>
                              </div>

                              <div className="relative h-7 rounded-xl bg-[#070d18] border border-slate-700 overflow-hidden">
                                {/* Golden sweet spot (38% - 62%) */}
                                <div
                                  className="absolute inset-y-0 bg-gradient-to-r from-amber-500/35 via-amber-300/65 to-amber-500/35 border-x border-amber-300/80"
                                  style={{
                                    left: `${SWEET_SPOT_MIN}%`,
                                    width: `${SWEET_SPOT_MAX - SWEET_SPOT_MIN}%`,
                                  }}
                                />
                                {/* Moving anvil strike indicator */}
                                <div
                                  className={`absolute top-0.5 bottom-0.5 w-2.5 -ml-1.25 rounded-md shadow-md ${
                                    inSweetSpot
                                      ? 'bg-amber-200 shadow-amber-300/80'
                                      : 'bg-cyan-300'
                                  }`}
                                  style={{ left: `${anvilCursor}%` }}
                                />
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={!canStrikeCrucible}
                              onClick={triggerForgeStrike}
                              className={`w-full min-h-[48px] rounded-xl text-sm font-extrabold border-2 transition-transform active:scale-[0.98] flex items-center justify-center gap-2 ${
                                canStrikeCrucible
                                  ? inSweetSpot
                                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 border-amber-100 shadow-lg'
                                    : 'bg-violet-600 hover:bg-violet-500 text-white border-violet-300/70 shadow'
                                  : 'bg-slate-800/80 text-slate-500 border-slate-700 cursor-not-allowed'
                              }`}
                            >
                              <Hammer className="w-4 h-4" />
                              <span>
                                {canStrikeCrucible
                                  ? `¡Golpear Yunque! (2x Nv.${activeForgeStack.level} → Nv.${nextLv})`
                                  : 'Necesitas al menos 2 gemas iguales'}
                              </span>
                            </button>

                            {/* Quick batch options for convenience */}
                            {(pairs > 1 || canCascadeType) && (
                              <div className="grid grid-cols-2 gap-2 pt-0.5">
                                <button
                                  type="button"
                                  disabled={pairs < 1}
                                  onClick={() => {
                                    onCombineGem(activeForgeStack.type, activeForgeStack.level, 'all');
                                    showNotice(
                                      `Forja rápida: ${pairs.toLocaleString('es-ES')} pares de ${meta.shortName} Nv.${activeForgeStack.level} → Nv.${nextLv}.`,
                                    );
                                  }}
                                  className="min-h-[40px] px-2.5 rounded-xl bg-[#14203b] hover:bg-[#1c2d52] border border-indigo-400/50 text-indigo-100 text-[11px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
                                >
                                  <Zap className="w-3.5 h-3.5 text-indigo-300" />
                                  <span>Combinar nivel (x{pairs.toLocaleString('es-ES')})</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={!canCascadeType}
                                  onClick={() => {
                                    onCombineGem(activeForgeStack.type, 1, 'max');
                                    showNotice(
                                      `Fusión Máxima completada para ${meta.name}.`,
                                    );
                                  }}
                                  className="min-h-[40px] px-2.5 rounded-xl bg-gradient-to-r from-amber-500/90 to-rose-500/90 hover:brightness-110 text-slate-950 text-[11px] font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40"
                                >
                                  <Flame className="w-3.5 h-3.5" />
                                  <span>Fusión Máxima</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-amber-950/40 border border-amber-400/40 px-3 py-2 text-center text-xs font-bold text-amber-200">
                            Esta gema ya alcanzó el Nivel Máximo (Nv. 15 · {curBonus}). ¡Engárzala en tu equipo!
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Owned Gem Stacks Selector (tap any stack to load it into the crucible) */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      Selecciona una gema para cargar en el crisol ({ownedGems.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ownedGems.map((stack) => {
                        const meta = GEM_CATALOG[stack.type];
                        const stackKey = `${stack.type}_${stack.level}`;
                        const isSelected =
                          activeForgeStack?.type === stack.type &&
                          activeForgeStack?.level === stack.level;
                        const canFuse = stack.level < MAX_GEM_LEVEL && stack.qty >= 2;

                        return (
                          <button
                            key={stackKey}
                            type="button"
                            onClick={() => setSelectedForgeKey(stackKey)}
                            className={`rounded-xl px-2.5 py-2 border text-left flex items-center justify-between gap-2 transition-colors ${
                              isSelected
                                ? 'bg-[#1a2947] border-amber-400 ring-1 ring-amber-300/60'
                                : 'bg-[#0e172a] border-slate-800 hover:bg-[#14223c]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <GemCrystalSvg color={meta.colorHex} level={stack.level} sizeClass="w-7 h-7" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {meta.shortName} · Nv.{stack.level}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono-num tabular-nums">
                                  {formatGemBonus(stack.type, stack.level)} · x{stack.qty.toLocaleString('es-ES')}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                                stack.level >= MAX_GEM_LEVEL
                                  ? 'bg-amber-900/70 text-amber-200 border border-amber-500/50'
                                  : canFuse
                                    ? 'bg-violet-900/80 text-violet-200 border border-violet-500/50'
                                    : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {stack.level >= MAX_GEM_LEVEL ? 'MÁX' : canFuse ? 'Lista' : '1/2'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* SECTION 2B: ENGARZAR HASTA 3 GEMAS POR OBJETO (HASTA NV. 45)    */}
          {/* =============================================================== */}
          {mainSection === 'forja' && forgeSubTab === 'engarzar' && (() => {
            const activeGems = activeEntry ? getItemSocketedGems(activeEntry.item) : [];
            const activeTotalLv = activeEntry ? getTotalGemLevel(activeEntry.item) : 0;
            const activeMaxSockets = activeEntry ? getMaxSocketsForItem(activeEntry.item) : MAX_SOCKETS_PER_ITEM;
            const activeMaxTotalLv = activeEntry ? getMaxTotalGemLevelForItem(activeEntry.item) : MAX_TOTAL_GEM_LEVEL;
            const activeIsRangedException = activeEntry ? isRangedExceptionWeapon(activeEntry.item) : false;
            const activeIsWeapon = activeEntry ? isWeaponItem(activeEntry.item) : false;
            const activeIsJewelry = activeEntry
              ? activeEntry.item.slot === 'collar' ||
                activeEntry.item.slot === 'anillo1' ||
                activeEntry.item.slot === 'anillo2'
              : false;
            const activeGlow =
              activeIsWeapon || activeIsJewelry ? getWeaponGlowProfile(activeGems) : null;

            return (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#0e2226] border border-emerald-500/40 px-3 py-2 text-xs text-emerald-100 flex items-start gap-2">
                  <Flame className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    Engarza hasta <strong className="text-amber-300">{MAX_SOCKETS_PER_ITEM} gemas</strong> (Nv. {MAX_TOTAL_GEM_LEVEL}) por pieza (<strong className="text-rose-300">no en Alas</strong>). El <strong className="text-sky-300">Collar y las Manillas</strong> brillan levemente en 3D con el color de sus gemas. <strong className="text-pink-300">Excepción Arcos y Pistolas/Rifles:</strong> hasta <strong className="text-amber-300">{MAX_RANGED_EXCEPTION_SOCKETS} gemas (Nv. {MAX_RANGED_EXCEPTION_TOTAL_GEM_LEVEL})</strong>.
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                  {/* Left Column: Socketable Equipment List */}
                  <div className="md:col-span-5 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      Armas, Armadura y Joyería ({socketableItems.length})
                    </div>
                    <div className="space-y-1.5 max-h-[360px] overflow-y-auto rpg-scroll pr-1">
                      {socketableItems.map((entry) => {
                        const isSelected = activeEntry?.key === entry.key;
                        const entryGems = getItemSocketedGems(entry.item);
                        const entryTotalLv = getTotalGemLevel(entry.item);
                        const entryIsJewelry =
                          entry.item.slot === 'collar' ||
                          entry.item.slot === 'anillo1' ||
                          entry.item.slot === 'anillo2';
                        const entryGlow =
                          isWeaponItem(entry.item) || entryIsJewelry
                            ? getWeaponGlowProfile(entryGems)
                            : null;

                        return (
                          <button
                            key={entry.key}
                            type="button"
                            onClick={() => setSelectedItemKey(entry.key)}
                            className={`w-full rounded-xl p-2 border text-left flex items-center gap-2.5 transition-colors ${
                              isSelected
                                ? 'bg-[#172947] border-cyan-400 ring-1 ring-cyan-300/60'
                                : 'bg-[#101a2d] border-slate-800 hover:bg-[#15223b]'
                            }`}
                          >
                            <div className="relative w-10 h-10 rounded-lg bg-[#08101f] border border-slate-700 flex items-center justify-center shrink-0">
                              <ItemIcon
                                visualStyle={entry.item.visualStyle}
                                slot={entry.item.slot}
                                className="w-8 h-8"
                              />
                              {entryTotalLv > 0 && (
                                <span
                                  className={`absolute -top-1.5 -right-1.5 px-1 rounded border text-[8px] font-mono-num tabular-nums font-bold shadow ${getCombinedGemBadgeClass(entryGems)}`}
                                >
                                  Nv.{entryTotalLv}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-bold text-white truncate">
                                  {entry.item.name}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                    entry.source === 'equipped'
                                      ? 'bg-emerald-900/90 text-emerald-200 border border-emerald-500/50'
                                      : 'bg-slate-800 text-slate-300'
                                  }`}
                                >
                                  {entry.source === 'equipped' && entry.equippedSlot
                                    ? `Eq · ${SLOT_SHORT_LABELS[entry.equippedSlot]}`
                                    : SLOT_SHORT_LABELS[entry.item.slot]}
                                </span>
                              </div>

                              <div className="text-[11px] mt-0.5 flex items-center gap-1.5 truncate">
                                {entryGems.length > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-amber-300 font-semibold truncate">
                                    <span className="inline-flex items-center gap-0.5 shrink-0">
                                      {entryGems.map((g) => (
                                        <svg
                                          key={g.type}
                                          viewBox="0 0 10 10"
                                          className="w-2.5 h-2.5 shrink-0"
                                          aria-hidden="true"
                                        >
                                          <circle
                                            cx="5"
                                            cy="5"
                                            r="4"
                                            fill={GEM_CATALOG[g.type].colorHex}
                                            stroke="#ffffff"
                                            strokeWidth="1"
                                          />
                                        </svg>
                                      ))}
                                    </span>
                                    <span className="font-mono-num tabular-nums">
                                      Nv.{entryTotalLv} ({entryGems.length}/{getMaxSocketsForItem(entry.item)})
                                    </span>
                                    {(entryGlow?.hasGlow || (entryIsJewelry && entryGems.length > 0)) && entryGlow && (
                                      <span className="text-cyan-300 truncate">
                                        · {entryGlow.colorSummaryLabel}
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">
                                    0/{getMaxSocketsForItem(entry.item)} gemas engarzadas
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Column: Selected Item 3-Socket Workbench */}
                  <div className="md:col-span-7 rounded-xl bg-[#0a1324] border border-slate-700/90 p-3 space-y-3">
                    {activeEntry ? (
                      <>
                        <div className="flex items-center gap-2.5 border-b border-slate-800 pb-2.5">
                          <div className="w-12 h-12 rounded-xl bg-[#101e36] border border-cyan-500/40 flex items-center justify-center shrink-0">
                            <ItemIcon
                              visualStyle={activeEntry.item.visualStyle}
                              slot={activeEntry.item.slot}
                              className="w-9 h-9"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-sm font-bold text-white truncate">
                                {activeEntry.item.name}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[11px] font-mono-num tabular-nums font-bold shrink-0 ${
                                  activeTotalLv > 0
                                    ? getCombinedGemBadgeClass(activeGems)
                                    : 'bg-slate-800 text-slate-300 border-slate-600'
                                }`}
                              >
                                Nv. {activeTotalLv} / {activeMaxTotalLv}
                              </span>
                            </div>
                            <div className="text-[11px] text-cyan-300 mt-0.5">
                              Acepta:{' '}
                              {getCompatibleGemTypesForItem(activeEntry.item)
                                .map((t) => GEM_CATALOG[t].shortName)
                                .join(', ')}
                            </div>
                            {activeIsRangedException && (
                              <div className="text-[10px] text-pink-300 font-semibold mt-0.5">
                                Excepción Arco/Pistola: hasta {activeMaxSockets} gemas (Nv. {activeMaxTotalLv}) · Sin límite de Crítico % ni Velocidad
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Weapon OR Jewelry Subtle Glow Intensity & Blended Color Preview */}
                        {(activeIsWeapon || activeIsJewelry) && activeGlow && (() => {
                          const glowVisible = activeIsJewelry ? activeGems.length > 0 : activeGlow.hasGlow;
                          const jewelryBarPct = Math.min(100, Math.max(14, Math.round((activeTotalLv / activeMaxTotalLv) * 100)));
                          const barPct = activeIsJewelry
                            ? jewelryBarPct
                            : Math.max(8, Math.round(activeGlow.normalized * 100));
                          return (
                            <div className="rounded-lg bg-[#0d192e] border border-slate-700/90 px-2.5 py-2 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <svg
                                    viewBox="0 0 16 16"
                                    className="w-4 h-4 shrink-0"
                                    aria-hidden="true"
                                  >
                                    <circle
                                      cx="8"
                                      cy="8"
                                      r="6"
                                      fill={glowVisible ? activeGlow.blendedCssHex : '#334155'}
                                      stroke="#ffffff"
                                      strokeWidth="1.4"
                                    />
                                  </svg>
                                  <span className="font-bold text-amber-200 truncate">
                                    {activeIsJewelry
                                      ? glowVisible
                                        ? 'Brillo sutil en 3D activo'
                                        : 'Brillo sutil natural'
                                      : activeGlow.tierLabel}
                                  </span>
                                </div>
                                <span className="text-cyan-200 font-semibold truncate">
                                  {glowVisible
                                    ? activeGlow.colorSummaryLabel
                                    : activeIsJewelry
                                      ? 'Engarza gemas para teñir el brillo'
                                      : `Activa desde Nv. ${WEAPON_GLOW_MIN_LEVEL}`}
                                </span>
                              </div>
                              <svg
                                viewBox="0 0 100 6"
                                preserveAspectRatio="none"
                                className="w-full h-2 rounded-full overflow-hidden block"
                                aria-label={`Intensidad de brillo nivel ${activeGlow.totalLevel} de ${activeMaxTotalLv}`}
                              >
                                <rect x="0" y="0" width="100" height="6" rx="3" fill="#1e293b" />
                                {glowVisible && (
                                  <rect
                                    x="0"
                                    y="0"
                                    width={barPct}
                                    height="6"
                                    rx="3"
                                    fill={activeGlow.blendedCssHex}
                                  />
                                )}
                              </svg>
                            </div>
                          );
                        })()}

                        {/* Socket Slots (3 standard, 4 for Bows & Pistols/Rifles) */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                            <span>
                              Ranuras de Gemas ({activeGems.length}/{activeMaxSockets})
                            </span>
                            <span className="font-mono-num tabular-nums text-amber-300">
                              Suma total: Nv. {activeTotalLv}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {Array.from({ length: activeMaxSockets }, (_, slotIdx) => {
                              const gem = activeGems[slotIdx];
                              if (!gem) {
                                return (
                                  <div
                                    key={`empty_socket_${slotIdx}`}
                                    className="rounded-lg bg-[#0d1729] border border-dashed border-slate-700 px-2.5 py-2 flex items-center justify-between text-xs text-slate-400"
                                  >
                                    <span>Ranura {slotIdx + 1} vacía</span>
                                    <span className="text-[10px] text-slate-500">
                                      1 gema de tipo distinto
                                    </span>
                                  </div>
                                );
                              }
                              const meta = GEM_CATALOG[gem.type];
                              return (
                                <div
                                  key={`socket_${gem.type}`}
                                  className="rounded-lg bg-[#111d33] border border-slate-700 px-2.5 py-1.5 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <GemCrystalSvg color={meta.colorHex} level={gem.level} />
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-amber-100 truncate">
                                        {meta.name} Nv.{gem.level}
                                      </div>
                                      <div className="text-[11px] text-emerald-300 font-mono-num tabular-nums font-bold">
                                        {formatGemBonus(gem.type, gem.level)} {meta.statLabel}
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onUnsocketGem(
                                        activeEntry.item.id,
                                        activeEntry.source,
                                        activeEntry.equippedSlot,
                                        gem.type,
                                      );
                                      showNotice(
                                        `${meta.name} Nv.${gem.level} retirada de ${activeEntry.item.name} y devuelta a tu bolsa.`,
                                      );
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold shrink-0"
                                  >
                                    Quitar
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Compatible Owned Gems */}
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-slate-300">
                            Gemas compatibles en tu bolsa:
                          </div>

                          {compatibleOwnedGems.length === 0 ? (
                            <div className="rounded-lg bg-[#0d182b] border border-slate-800 p-3 text-center space-y-2">
                              <p className="text-xs text-slate-400">
                                No tienes gemas compatibles (
                                {getCompatibleGemTypesForItem(activeEntry.item)
                                  .map((t) => GEM_CATALOG[t].shortName)
                                  .join(' / ')}
                                ) en tu bolsa.
                              </p>
                              <button
                                type="button"
                                onClick={() => setMainSection('ventas')}
                                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold"
                              >
                                Comprar Gemas en Ventas
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1.5 max-h-[190px] overflow-y-auto rpg-scroll pr-1">
                              {compatibleOwnedGems.map((gem) => {
                                const meta = GEM_CATALOG[gem.type];
                                const bonusText = formatGemBonus(gem.type, gem.level);
                                const existingSameType = activeGems.find(
                                  (g) => g.type === gem.type,
                                );
                                const isSameExactLevel =
                                  existingSameType?.level === gem.level;
                                const isFullNewType =
                                  !existingSameType &&
                                  activeGems.length >= activeMaxSockets;
                                const isDisabled = isFullNewType || isSameExactLevel;
                                const projectedTotal = existingSameType
                                  ? activeTotalLv - existingSameType.level + gem.level
                                  : activeTotalLv + gem.level;

                                return (
                                  <div
                                    key={`${gem.type}_${gem.level}`}
                                    className="rounded-lg bg-[#111e35] border border-slate-700/80 px-2.5 py-2 flex items-center justify-between gap-2"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <GemCrystalSvg color={meta.colorHex} level={gem.level} />
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-white truncate">
                                          {meta.shortName} Nv.{gem.level}{' '}
                                          <span className="text-emerald-300 font-mono-num">
                                            ({bonusText})
                                          </span>
                                        </div>
                                        <div className="text-[10px] text-slate-300 flex items-center gap-1.5 flex-wrap">
                                          <span>Tienes: x{gem.qty.toLocaleString('es-ES')}</span>
                                          {!isFullNewType && !isSameExactLevel && (
                                            <span className="text-amber-300 font-mono-num font-bold">
                                              → Total Nv.{projectedTotal}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      disabled={isDisabled}
                                      onClick={() => {
                                        onSocketGem(
                                          activeEntry.item.id,
                                          activeEntry.source,
                                          activeEntry.equippedSlot,
                                          gem.type,
                                          gem.level,
                                        );
                                        showNotice(
                                          `¡${meta.name} Nv.${gem.level} (${bonusText}) engarzada en ${activeEntry.item.name}! Total: Nv.${projectedTotal}.`,
                                        );
                                      }}
                                      className={`min-h-[36px] px-3 rounded-lg text-xs font-bold shrink-0 ${
                                        isDisabled
                                          ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                                          : existingSameType
                                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                      }`}
                                    >
                                      {isSameExactLevel
                                        ? 'Activa'
                                        : isFullNewType
                                          ? `${activeMaxSockets}/${activeMaxSockets} lleno`
                                          : existingSameType
                                            ? 'Reemplazar'
                                            : 'Engarzar'}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400 text-center py-6">
                        No tienes armas ni armaduras disponibles para engarzar.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
