import { useState } from 'react';
import { Check, Coins, Lock, Shield, Sparkles, Swords, X } from 'lucide-react';
import { CLASS_VENDOR_CATALOGS, ClassShopOffer } from '../data/classShops';
import { GEM_CATALOG, getCombinedGemBadgeClass, getItemSocketedGems, getTotalGemLevel } from '../data/gems';
import { RARITY_META, SLOT_SHORT_LABELS, getItemEquipLockReason } from '../data/items';
import { getClassDisplayName } from '../data/quests';
import { CharacterClassId, GameItem, PlayableClassId, SubclassId } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface ClassVendorModalProps {
  classId: PlayableClassId | null;
  characterClass: CharacterClassId;
  subclass: SubclassId | null;
  gold: number;
  onClose: () => void;
  onBuyItem: (offer: ClassShopOffer, equipImmediately: boolean) => void;
}

export function ClassVendorModal({
  classId,
  characterClass,
  subclass,
  gold,
  onClose,
  onBuyItem,
}: ClassVendorModalProps) {
  const [section, setSection] = useState<'armaduras' | 'armas'>('armas');
  const [notice, setNotice] = useState<string | null>(null);

  if (!classId) return null;

  const catalog = CLASS_VENDOR_CATALOGS[classId];
  const isMatchingClass = characterClass === classId;
  const activeOffers = section === 'armaduras' ? catalog.armorItems : catalog.weaponItems;

  const formatStats = (item: GameItem) => {
    const parts: string[] = [];
    if (item.stats.hp) parts.push(`+${item.stats.hp} HP`);
    if (item.stats.sp) parts.push(`+${item.stats.sp} SP`);
    if (item.stats.atk) parts.push(`+${item.stats.atk} ATQ`);
    if (item.stats.def) parts.push(`+${item.stats.def} DEF`);
    if (item.stats.vel) parts.push(`+${item.stats.vel} VEL`);
    if (item.stats.moveSpeed) parts.push(`+${item.stats.moveSpeed}% Vel.Mov`);
    if (item.stats.critPct) parts.push(`+${item.stats.critPct}% Crít`);
    return parts;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/74 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Tienda de ${catalog.className}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] md:max-w-[780px] max-h-[91dvh] rounded-2xl border border-[#4a4159] bg-[#121118] shadow-[0_24px_64px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#191624] border-b border-[#342e44] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider shrink-0 ${catalog.badgeClass}`}
              >
                {catalog.className}
              </span>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#f6e4b8] truncate">
                {catalog.npcName} · {catalog.npcTitle}
              </h2>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              Compra armadura, joyas o armas de {catalog.className} para probar cada animación de combate.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-2.5 py-1 rounded-lg bg-[#221c12] border border-amber-400/50 flex items-center gap-1.5 text-xs font-mono-num tabular-nums font-bold text-amber-300">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{gold.toLocaleString('es-ES')}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar tienda de clase"
              className="min-w-[38px] min-h-[38px] rounded-xl bg-[#241f31] hover:bg-[#312b42] border border-[#433b56] flex items-center justify-center text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2 Dedicated Sections: Armaduras | Armas */}
        <div className="px-3.5 pt-3 pb-2 bg-[#14121d] border-b border-[#2b2638] shrink-0 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSection('armaduras');
                setNotice(null);
              }}
              className={`min-h-[42px] rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                section === 'armaduras'
                  ? catalog.buttonClass
                  : 'bg-[#1c1928] text-slate-300 border-[#363047] hover:bg-[#252136]'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Armaduras y Joyas ({catalog.armorItems.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('armas');
                setNotice(null);
              }}
              className={`min-h-[42px] rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                section === 'armas'
                  ? catalog.buttonClass
                  : 'bg-[#1c1928] text-slate-300 border-[#363047] hover:bg-[#252136]'
              }`}
            >
              <Swords className="w-4 h-4" />
              <span>Armas de {catalog.className} ({catalog.weaponItems.length})</span>
            </button>
          </div>

          {!isMatchingClass && (
            <div className="px-3 py-2 rounded-lg bg-rose-950/75 border border-rose-500/50 text-[11px] text-rose-100 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              <span>
                {characterClass === 'sin_clase'
                  ? `Aún no tienes clase. Elige ${catalog.className} con Valerius para poder equipar este arsenal (puedes comprarlo y guardarlo en tu Mochila).`
                  : `Tu clase actual es ${getClassDisplayName(characterClass)}. Solo un ${catalog.className} puede equipar estas armas y armaduras.`}
              </span>
            </div>
          )}

          {notice && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-950/90 border border-emerald-400/50 text-xs text-emerald-100 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 truncate">
                <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="truncate">{notice}</span>
              </span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-emerald-300 hover:text-white text-[11px] font-bold shrink-0"
              >
                OK
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Items List */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-3.5 grid grid-cols-1 md:grid-cols-2 gap-2.5 content-start">
          {activeOffers.map((offer) => {
            const { item } = offer;
            const canAfford = gold >= offer.price;
            const itemLockReason = getItemEquipLockReason(item, characterClass, subclass);
            const canEquipItem = !itemLockReason;
            const gems = getItemSocketedGems(item);
            const totalGemLv = getTotalGemLevel(item);
            const rarity = RARITY_META[item.rarity];
            const statsList = formatStats(item);

            return (
              <div
                key={offer.offerId}
                className="rounded-xl bg-[#191724] border border-[#352f46] p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <div className="relative w-12 h-12 rounded-xl bg-[#110f18] border border-[#443c57] flex items-center justify-center shrink-0">
                    <ItemIcon
                      visualStyle={item.visualStyle}
                      slot={item.slot}
                      className="w-9 h-9"
                    />
                    {totalGemLv > 0 && (
                      <span
                        className={`absolute -top-1.5 -right-1.5 px-1 rounded border text-[8px] font-mono-num tabular-nums font-bold shadow ${getCombinedGemBadgeClass(gems)}`}
                      >
                        Nv.{totalGemLv}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-[#f7f2e8] truncate">
                        {item.name}
                      </h3>
                      <span className="font-mono-num tabular-nums text-[11px] font-bold text-amber-300 shrink-0">
                        {offer.price.toLocaleString('es-ES')} Oro
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px]">
                      <span className={`font-semibold ${rarity.textClass}`}>
                        {rarity.label}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300 font-semibold">
                        {item.allowedSlots && item.allowedSlots.length > 1
                          ? item.allowedSlots.map((s) => SLOT_SHORT_LABELS[s]).join(' / ')
                          : SLOT_SHORT_LABELS[item.slot]}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-1 text-[11px] font-mono-num tabular-nums font-semibold text-amber-200">
                      {statsList.map((st) => (
                        <span key={st}>{st}</span>
                      ))}
                    </div>

                    {gems.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-cyan-200">
                        {gems.map((g) => (
                          <span key={g.type} className="inline-flex items-center gap-1">
                            <svg viewBox="0 0 8 8" className="w-2 h-2" aria-hidden="true">
                              <circle
                                cx="4"
                                cy="4"
                                r="3.4"
                                fill={GEM_CATALOG[g.type].colorHex}
                                stroke="#ffffff"
                                strokeWidth="0.8"
                              />
                            </svg>
                            {GEM_CATALOG[g.type].shortName} {g.level}
                          </span>
                        ))}
                      </div>
                    )}

                    {offer.animHint && (
                      <div className="mt-1.5 px-2 py-1 rounded-md bg-[#110f1a] border border-[#3a334e] text-[10px] text-amber-200/95 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                        <span className="leading-snug">{offer.animHint}</span>
                      </div>
                    )}

                    <p className="text-[11px] text-slate-400 mt-1 leading-snug line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      onBuyItem(offer, false);
                      setNotice(`${item.name} guardado en tu mochila.`);
                    }}
                    className={`min-h-[38px] rounded-lg text-[11px] font-bold border transition-transform active:scale-95 ${
                      canAfford
                        ? 'bg-[#262136] hover:bg-[#312b45] text-slate-100 border-[#4b4263]'
                        : 'bg-slate-800/70 text-slate-500 border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    Comprar
                  </button>
                  <button
                    type="button"
                    disabled={!canAfford || !canEquipItem}
                    title={itemLockReason ?? undefined}
                    onClick={() => {
                      onBuyItem(offer, true);
                      setNotice(`¡${item.name} comprado y equipado!`);
                    }}
                    className={`min-h-[38px] rounded-lg text-[11px] font-bold border transition-transform active:scale-95 flex items-center justify-center gap-1 px-1.5 ${
                      !canEquipItem
                        ? 'bg-rose-950/60 text-rose-200 border-rose-500/45 cursor-not-allowed'
                        : canAfford
                          ? catalog.buttonClass
                          : 'bg-slate-800/70 text-slate-500 border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    {!canEquipItem && <Lock className="w-3 h-3 shrink-0" />}
                    <span className="truncate">
                      {canEquipItem ? 'Comprar y Equipar' : itemLockReason ?? `Solo ${catalog.className}`}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
