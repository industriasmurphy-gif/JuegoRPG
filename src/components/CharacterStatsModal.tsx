import {
  Backpack,
  Coins,
  Crown,
  Flame,
  Gem,
  Heart,
  Shield,
  Sparkles,
  Sword,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  GEM_CATALOG,
  formatGemBonus,
  getItemSocketedGems,
  getTotalGemLevel,
} from '../data/gems';
import { formatWingEffects, getReencarnacionTier } from '../data/items';
import { getClassDisplayName } from '../data/quests';
import { CharacterClassId, EquippedGear, GameItem } from '../types/game';

export interface StatLayer {
  hp: number;
  sp: number;
  atk: number;
  def: number;
  vel: number;
}

export interface StatBreakdown {
  base: StatLayer;
  permanent: StatLayer;
  gear: StatLayer;
  gems: StatLayer;
  total: StatLayer;
}

interface CharacterStatsModalProps {
  isOpen: boolean;
  gold: number;
  currentHp: number;
  characterClass: CharacterClassId;
  equippedGear: EquippedGear;
  statBreakdown: StatBreakdown;
  critChancePercent: number;
  bonusMoveSpeedPct: number;
  bonusCritPct: number;
  hasRangedRuleException: boolean;
  onClose: () => void;
  onOpenInventory: () => void;
}

export function CharacterStatsModal({
  isOpen,
  gold,
  currentHp,
  characterClass,
  equippedGear,
  statBreakdown,
  critChancePercent,
  bonusMoveSpeedPct,
  bonusCritPct,
  hasRangedRuleException,
  onClose,
  onOpenInventory,
}: CharacterStatsModalProps) {
  if (!isOpen) return null;

  const { base, permanent, gear, gems, total } = statBreakdown;
  const wingTier = getReencarnacionTier(equippedGear.alas);
  const activeWingEffectsLabel = formatWingEffects(equippedGear.alas?.effects);
  const hasWeapon = Boolean(equippedGear.arma1 || equippedGear.arma2);
  const bonusAgility = Math.max(0, total.vel - 100);
  const moveSpeedMult = Math.max(0.75, (total.vel + bonusMoveSpeedPct) / 100);
  const estNormalDmg = Math.round(hasWeapon ? total.atk * 1.48 + 13 : total.atk * 0.85 + 7);
  const effectiveCritMult =
    critChancePercent > 100 ? 1.55 + ((critChancePercent - 100) / 100) * 0.95 : 1.55;
  const estCritDmg = Math.round(estNormalDmg * effectiveCritMult);
  const defFlatReduction = Math.round(total.def * 0.16);

  const socketedEntries = (Object.values(equippedGear) as Array<GameItem | null>).filter(
    (item): item is GameItem => Boolean(item && getItemSocketedGems(item).length > 0),
  );
  const totalSocketedGemsCount = socketedEntries.reduce(
    (sum, item) => sum + getItemSocketedGems(item).length,
    0,
  );

  const rows: Array<{
    key: keyof StatLayer;
    label: string;
    short: string;
    icon: typeof Heart;
    colorClass: string;
    extraNote?: string;
  }> = [
    {
      key: 'hp',
      label: 'Vitalidad',
      short: 'HP',
      icon: Heart,
      colorClass: 'text-emerald-300',
      extraNote: `Actual: ${currentHp}/${total.hp}`,
    },
    {
      key: 'sp',
      label: 'Espíritu',
      short: 'SP',
      icon: Sparkles,
      colorClass: 'text-sky-300',
      extraNote: 'Energía arcana',
    },
    {
      key: 'atk',
      label: 'Fuerza',
      short: 'ATQ',
      icon: Sword,
      colorClass: 'text-rose-300',
      extraNote: `Golpe ~${estNormalDmg} · Crít ~${estCritDmg}`,
    },
    {
      key: 'def',
      label: 'Defensa',
      short: 'DEF',
      icon: Shield,
      colorClass: 'text-amber-300',
      extraNote: `Mitiga -${defFlatReduction} daño`,
    },
    {
      key: 'vel',
      label: 'Agilidad',
      short: 'AGI',
      icon: Wind,
      colorClass: 'text-cyan-300',
      extraNote: `Vel ×${moveSpeedMult.toFixed(2)} · Crít ${critChancePercent}%`,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Estado y Estadísticas de Elid"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] md:max-w-[640px] max-h-[92dvh] rounded-2xl border border-[#52493b] bg-[#121117] bg-[radial-gradient(ellipse_at_top,#251d2e_0%,#121117_68%)] shadow-[0_24px_64px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden text-[#f3efe6]"
      >
        {/* Top Title Bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#191721] border-b border-[#342f40] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-display text-sm sm:text-base font-bold text-[#f3dca2] truncate">
              Estado del Personaje · Elid
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#221c12] border border-amber-400/45 text-amber-200 text-xs font-mono-num tabular-nums font-bold">
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{gold.toLocaleString('es-ES')}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Estado del Personaje"
              className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center text-[#b7adc9] hover:text-amber-200 transition-colors"
            >
              <span className="w-8 h-8 rounded-lg bg-[#231f2e] border border-[#3e374e] flex items-center justify-center hover:border-amber-400/60">
                <X className="w-4 h-4 stroke-[2.4]" />
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-4 space-y-4">
          {/* Hero Identity Strip */}
          <div className="rounded-xl bg-[#181622] border border-[#342f42] p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-baseline gap-2">
                <h2 className="font-display text-lg font-bold text-[#f8e7bc]">Elid</h2>
                <span className="text-xs font-semibold text-amber-300">
                  {getClassDisplayName(characterClass)}
                </span>
              </div>
              <div className="text-xs text-[#a9a0ba] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>Nivel 1</span>
                <span aria-hidden="true">·</span>
                <span>Cementerio Sombrío</span>
                {wingTier > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-pink-300 font-medium">
                      Reencarnación {wingTier} activa
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[11px] text-[#9e95b0]">Poder de Combate</div>
              <div className="font-mono-num tabular-nums text-lg font-extrabold text-amber-300">
                {Math.round(total.atk * 2.4 + total.def * 1.6 + total.vel * 1.2 + total.hp * 0.25)}
              </div>
            </div>
          </div>

          {/* CRIT % & MOVEMENT SPEED SCALING CARD (SUPPORTS >100% BOW/PISTOL EXCEPTION) */}
          <div className="rounded-xl bg-[#161c26] border border-cyan-400/40 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Zap className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="font-display text-sm font-bold text-cyan-100 truncate">
                  Crítico (%) y Velocidad de Movimiento
                </span>
              </div>
              <span
                className={`font-mono-num tabular-nums text-base font-extrabold shrink-0 ${
                  critChancePercent > 100 ? 'text-pink-300' : 'text-amber-300'
                }`}
              >
                {critChancePercent}% Crít
              </span>
            </div>

            <div className="h-2.5 rounded-full bg-[#0d1118] border border-cyan-500/30 overflow-hidden">
              <div
                className={`h-full transition-[width] duration-300 ${
                  critChancePercent > 100
                    ? 'bg-gradient-to-r from-amber-300 via-pink-500 to-fuchsia-400'
                    : 'bg-gradient-to-r from-cyan-400 via-amber-300 to-rose-400'
                }`}
                style={{ width: `${Math.min(100, critChancePercent)}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#b9cde0]">
              <span>
                Base 10% + <strong className="text-cyan-200">+{bonusAgility} AGI</strong>
                {bonusCritPct > 0 && (
                  <>
                    {' '}
                    + <strong className="text-pink-300">+{bonusCritPct}% Gemas Crít</strong>
                  </>
                )}
              </span>
              <span className="font-mono-num tabular-nums text-amber-200 font-semibold">
                {critChancePercent > 100
                  ? `⚡ Super-Crítico ×${effectiveCritMult.toFixed(2)} (Sin Tope)`
                  : hasRangedRuleException
                    ? 'Daño Crítico ×1.55 · Sin tope 100% (Arco/Pistola)'
                    : 'Daño Crítico ×1.55 · Tope 100%'}
              </span>
            </div>

            <div className="pt-1.5 border-t border-cyan-500/20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-cyan-200 font-semibold">
                Velocidad al correr: <strong className="font-mono-num">×{moveSpeedMult.toFixed(2)}</strong>
              </span>
              <span className="text-[#b9cde0] font-mono-num">
                {bonusMoveSpeedPct > 0
                  ? `+${bonusMoveSpeedPct}% por Gemas/Equipo de Vel. Mov.`
                  : 'Equipa Gema de Vel. Movimiento para correr más rápido'}
              </span>
            </div>
          </div>

          {/* DETAILED ATTRIBUTES BREAKDOWN TABLE */}
          <div className="rounded-xl bg-[#16141f] border border-[#312c3f] overflow-hidden">
            <div className="grid grid-cols-[1.45fr_0.7fr_0.6fr_0.6fr_0.6fr_0.6fr] gap-1 px-3 py-2 bg-[#1e1b29] border-b border-[#312c3f] text-[10px] font-bold text-[#a69db8]">
              <span>Atributo</span>
              <span className="text-right text-amber-200">Total</span>
              <span className="text-right">Base</span>
              <span className="text-right text-emerald-300">Clase</span>
              <span className="text-right text-sky-300">Equipo</span>
              <span className="text-right text-fuchsia-300">Gemas</span>
            </div>

            <div className="divide-y divide-[#252132]">
              {rows.map((row) => {
                const Icon = row.icon;
                return (
                  <div
                    key={row.key}
                    className="grid grid-cols-[1.45fr_0.7fr_0.6fr_0.6fr_0.6fr_0.6fr] gap-1 items-center px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-[#f3efe6]">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${row.colorClass}`} />
                        <span className="truncate">{row.label}</span>
                      </div>
                      {row.extraNote && (
                        <div className="text-[10px] text-[#9b92ad] truncate pl-5">
                          {row.extraNote}
                        </div>
                      )}
                    </div>
                    <div className={`text-right font-mono-num tabular-nums font-extrabold ${row.colorClass}`}>
                      {total[row.key]}
                    </div>
                    <div className="text-right font-mono-num tabular-nums text-[#b8b0c9]">
                      {base[row.key]}
                    </div>
                    <div className="text-right font-mono-num tabular-nums text-emerald-300/90">
                      {permanent[row.key] > 0 ? `+${permanent[row.key]}` : '—'}
                    </div>
                    <div className="text-right font-mono-num tabular-nums text-sky-300/90">
                      {gear[row.key] > 0 ? `+${gear[row.key]}` : '—'}
                    </div>
                    <div className="text-right font-mono-num tabular-nums text-fuchsia-300/90">
                      {gems[row.key] > 0 ? `+${gems[row.key]}` : '—'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ACTIVE SOCKETED GEMS ON EQUIPPED GEAR */}
          <div className="rounded-xl bg-[#16141f] border border-[#312c3f] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#e6dec8]">
              <span className="flex items-center gap-1.5">
                <Gem className="w-3.5 h-3.5 text-cyan-300" />
                Gemas activas en tu equipo ({totalSocketedGemsCount})
              </span>
              {wingTier > 0 && activeWingEffectsLabel && (
                <span className="text-[11px] font-medium text-pink-300 flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  {activeWingEffectsLabel}
                </span>
              )}
            </div>

            {socketedEntries.length === 0 ? (
              <p className="text-[11px] text-[#988fab]">
                No tienes gemas engarzadas en piezas equipadas. Visita al Comerciante para engarzar hasta 3 gemas Nv.15 por pieza (hasta Nv.45).
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {socketedEntries.map((item) => {
                  const itemGems = getItemSocketedGems(item);
                  const totalLv = getTotalGemLevel(item);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg bg-[#1d1929] border border-[#322b44] px-2.5 py-2 space-y-1 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#f3efe6] truncate">{item.name}</span>
                        <span className="font-mono-num tabular-nums text-[10px] font-extrabold text-amber-300 shrink-0">
                          Nv.{totalLv}
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        {itemGems.map((gem) => {
                          const meta = GEM_CATALOG[gem.type];
                          return (
                            <div
                              key={gem.type}
                              className="flex items-center justify-between gap-2 text-[10px]"
                            >
                              <span className="text-[#b8afc9] truncate flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: meta.colorHex }}
                                />
                                {meta.shortName} Nv.{gem.level}
                              </span>
                              <span className="font-mono-num tabular-nums font-bold text-emerald-300 shrink-0">
                                {formatGemBonus(gem.type, gem.level)}
                              </span>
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
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 bg-[#171520] border-t border-[#312c3f] flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenInventory}
            className="flex-1 min-h-[44px] rounded-xl bg-[#d99b38] hover:bg-[#e8ab45] active:scale-[0.99] text-[#14110b] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all"
          >
            <Backpack className="w-4 h-4" />
            <span>Abrir Equipo e Inventario</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-[#242032] hover:bg-[#2f2942] border border-[#413957] text-[#ece6f6] font-semibold text-xs sm:text-sm transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
