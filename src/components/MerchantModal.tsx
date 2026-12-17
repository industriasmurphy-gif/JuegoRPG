import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Coins,
  Flame,
  Gem,
  Hammer,
  Info,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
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
  onCombineGem: (type: GemType, level: number, mode: CombineMode) => void;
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

function GemCrystalSvg({ color, level }: { color: string; level?: number }) {
  return (
    <svg viewBox="0 0 40 40" className="w-8 h-8 shrink-0" aria-hidden="true">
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/72 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Comerciante de Gemas"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] md:max-w-[820px] max-h-[92dvh] rounded-2xl border-2 border-cyan-400/70 bg-[#0d1626] shadow-[0_24px_60px_rgba(2,10,24,0.85)] flex flex-col overflow-hidden text-slate-100"
      >
        {/* Top Merchant Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#10253f] via-[#132f4f] to-[#0f2238] border-b border-cyan-400/40 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-300/60 flex items-center justify-center shrink-0">
              <Gem className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-cyan-100 truncate">
                Comerciante de Gemas
              </h2>
              <p className="text-[11px] text-cyan-200/80 truncate">
                Hasta {MAX_SOCKETS_PER_ITEM} gemas por objeto (Nv. {MAX_TOTAL_GEM_LEVEL} máx.) · Brillo en armas, collar y manillas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-2.5 py-1 rounded-lg bg-[#091220] border border-amber-400/50 flex items-center gap-1.5 text-xs font-mono-num font-bold text-amber-300">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{gold.toLocaleString('es-ES')}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar comerciante"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2 MAIN SECTIONS: 1. Ventas | 2. Forja de Gemas (Combinar & Engarzar) */}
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
              <span>1. Ventas (Gemas)</span>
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
              <span>2. Forja de Gemas ({totalGemsCount.toLocaleString('es-ES')})</span>
            </button>
          </div>

          {/* 2 Sub-functions inside Section 2 */}
          {mainSection === 'forja' && (
            <div className="grid grid-cols-2 gap-2 bg-[#070d18] p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setForgeSubTab('combinar');
                  setStatusNotice(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  forgeSubTab === 'combinar'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-300 hover:bg-slate-800/80'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Combinar Gemas (Nv. 1–15)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgeSubTab('engarzar');
                  setStatusNotice(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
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
            <div className="px-3 py-1.5 rounded-lg bg-cyan-950/90 border border-cyan-400/50 text-xs text-cyan-100 flex items-center justify-between gap-2">
              <span>{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="text-cyan-300 hover:text-white text-[11px] font-bold"
              >
                OK
              </button>
            </div>
          )}
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-3.5 space-y-3">
          {/* =============================================================== */}
          {/* SECTION 1: VENTAS (TIENDA DE GEMAS NV. 1)                       */}
          {/* =============================================================== */}
          {mainSection === 'ventas' && (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-[#111e33] border border-cyan-500/30 px-3 py-2 text-xs text-slate-300 flex items-start gap-2">
                <Info className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                <span>
                  Cada gema Nv. 1 otorga <strong className="text-amber-300">+5</strong> a su atributo.
                  Compra varias y ve a <strong className="text-amber-200">Forja → Combinar</strong> para subirlas hasta{' '}
                  <strong className="text-rose-300">Nv. 15 (+75)</strong>.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {GEM_TYPES_ORDERED.map((type) => {
                  const meta = GEM_CATALOG[type];
                  const ownedLv1 = gemPouch[getGemPouchKey(type, 1)] ?? 0;
                  return (
                    <div
                      key={type}
                      className="rounded-xl bg-[#111c30] border border-slate-700/90 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="w-11 h-11 rounded-xl bg-[#091220] border border-slate-700 flex items-center justify-center shrink-0">
                          <GemCrystalSvg color={meta.colorHex} level={1} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-white truncate">{meta.name}</h3>
                            <span className="font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
                              Nv. 1 · {formatGemBonus(type, 1)}
                            </span>
                          </div>
                          <div className="text-[11px] text-cyan-300 font-semibold">
                            {meta.statLabel}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Uso: {meta.compatibleLabel}
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            En bolsa (Nv. 1):{' '}
                            <span className="font-mono-num font-bold text-emerald-300">
                              {ownedLv1.toLocaleString('es-ES')}
                            </span>{' '}
                            · Precio:{' '}
                            <span className="font-mono-num text-amber-300">{meta.priceLv1} Oro</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { qty: 1, label: 'x1' },
                          { qty: 16, label: 'x16 (Nv5)' },
                          { qty: 256, label: 'x256' },
                          { qty: 4096, label: 'x4096' },
                        ].map((opt) => {
                          const cost = opt.qty * meta.priceLv1;
                          const canAfford = gold >= cost;
                          return (
                            <button
                              key={opt.qty}
                              type="button"
                              disabled={!canAfford}
                              onClick={() => {
                                onBuyGem(type, opt.qty);
                                showNotice(
                                  `Compraste ${opt.qty.toLocaleString('es-ES')}x ${meta.name} Nv. 1.`,
                                );
                              }}
                              className={`min-h-[40px] px-1.5 rounded-lg text-[11px] font-bold border transition-transform active:scale-95 flex flex-col items-center justify-center ${
                                canAfford
                                  ? 'bg-cyan-600 hover:bg-cyan-500 text-white border-cyan-300/60'
                                  : 'bg-slate-800/70 text-slate-500 border-slate-700 cursor-not-allowed'
                              }`}
                            >
                              <span>{opt.label}</span>
                              <span className="text-[9px] font-mono-num opacity-90">
                                {cost >= 1000 ? `${Math.round(cost / 1000)}k` : cost}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* SECTION 2A: COMBINAR GEMAS (2x Nv. N -> 1x Nv. N+1, HASTA NV 15)*/}
          {/* =============================================================== */}
          {mainSection === 'forja' && forgeSubTab === 'combinar' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#141730] border border-violet-500/40 px-3 py-2 text-xs text-violet-100 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
                <span>
                  Regla de combinación: <strong className="text-amber-300">2 gemas Nv. N → 1 gema Nv. N+1</strong>{' '}
                  hasta <strong className="text-amber-300">Nv. 15 (+75)</strong>. Usa{' '}
                  <strong className="text-cyan-300">Fusión Máxima</strong> para combinar automáticamente en cascada.
                </span>
              </div>

              {ownedGems.length === 0 ? (
                <div className="rounded-xl bg-[#101a2c] border border-slate-800 p-6 text-center space-y-2">
                  <Gem className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="text-sm font-semibold text-slate-300">
                    Aún no tienes gemas en tu bolsa.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMainSection('ventas')}
                    className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold"
                  >
                    Ir a Ventas de Gemas
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {GEM_TYPES_ORDERED.map((type) => {
                    const stacks = ownedGems.filter((g) => g.type === type);
                    if (stacks.length === 0) return null;
                    const meta = GEM_CATALOG[type];
                    const canCascadeAny = stacks.some(
                      (s) => s.level < MAX_GEM_LEVEL && s.qty >= 2,
                    );

                    return (
                      <div
                        key={type}
                        className="rounded-xl bg-[#111b2e] border border-slate-700/85 p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <GemCrystalSvg color={meta.colorHex} level={stacks[0].level} />
                            <div>
                              <h3 className="text-sm font-bold text-white">{meta.name}</h3>
                              <div className="text-[11px] text-slate-400">
                                {meta.statLabel} · {meta.compatibleLabel}
                              </div>
                            </div>
                          </div>

                          {canCascadeAny && (
                            <button
                              type="button"
                              onClick={() => {
                                onCombineGem(type, 1, 'max');
                                showNotice(
                                  `Fusión Máxima aplicada en ${meta.name} (combinando pares 2→1 hasta el nivel más alto).`,
                                );
                              }}
                              className="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:brightness-110 text-slate-950 text-xs font-extrabold shadow flex items-center gap-1.5"
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>Fusión Máxima</span>
                            </button>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          {stacks.map((stack) => {
                            const isMax = stack.level >= MAX_GEM_LEVEL;
                            const pairs = Math.floor(stack.qty / 2);
                            const canFuse = !isMax && pairs >= 1;
                            const curBonusText = formatGemBonus(stack.type, stack.level);
                            const nextBonusText = formatGemBonus(stack.type, stack.level + 1);

                            return (
                              <div
                                key={`${stack.type}_${stack.level}`}
                                className="rounded-lg bg-[#0a1222] border border-slate-800 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`px-2 py-0.5 rounded-md border text-[11px] font-mono-num font-bold shrink-0 ${meta.badgeClass}`}
                                  >
                                    Nv. {stack.level}
                                  </span>
                                  <div className="text-xs min-w-0">
                                    <div className="font-bold text-slate-100 flex items-center gap-1.5 flex-wrap">
                                      <span>{curBonusText} {meta.shortName}</span>
                                      <span className="text-slate-400 font-mono-num">
                                        · x{stack.qty.toLocaleString('es-ES')}
                                      </span>
                                      {stack.level >= WEAPON_GLOW_MIN_LEVEL && (
                                        <span className="text-[10px] text-amber-300 font-semibold">
                                          ✨ Brillo Arma
                                        </span>
                                      )}
                                    </div>
                                    {!isMax ? (
                                      <div className="text-[11px] text-slate-400 flex items-center gap-1">
                                        <span>2x Nv.{stack.level}</span>
                                        <ArrowRight className="w-3 h-3 text-violet-400" />
                                        <span className="text-violet-300 font-semibold">
                                          1x Nv.{stack.level + 1} ({nextBonusText})
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="text-[11px] text-amber-300 font-bold">
                                        Nivel Máximo Alcanzado ({curBonusText})
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {!isMax && (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      disabled={!canFuse}
                                      onClick={() => {
                                        onCombineGem(stack.type, stack.level, 'one');
                                        showNotice(
                                          `Combinaste 2x ${meta.shortName} Nv.${stack.level} → 1x Nv.${stack.level + 1} (${nextBonusText}).`,
                                        );
                                      }}
                                      className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold border ${
                                        canFuse
                                          ? 'bg-violet-600 hover:bg-violet-500 text-white border-violet-300/60'
                                          : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                                      }`}
                                    >
                                      Combinar 1x
                                    </button>
                                    {pairs > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onCombineGem(stack.type, stack.level, 'all');
                                          showNotice(
                                            `Combinaste ${pairs.toLocaleString('es-ES')} pares de ${meta.shortName} Nv.${stack.level} → Nv.${stack.level + 1}.`,
                                          );
                                        }}
                                        className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-300/60"
                                      >
                                        Todo (x{pairs.toLocaleString('es-ES')})
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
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
