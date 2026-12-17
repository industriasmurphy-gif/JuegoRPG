import { Check, Coins, Shield, Sparkles, X } from 'lucide-react';
import {
  FUTURISTIC_SHOP_OFFERS,
  FuturisticShopOffer,
} from '../data/futuristicShop';
import { EquippedGear, GameItem } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface TechVendorModalProps {
  isOpen: boolean;
  gold: number;
  equippedGear: EquippedGear;
  inventory: GameItem[];
  onClose: () => void;
  onBuyOffer: (offer: FuturisticShopOffer, equipImmediately: boolean) => void;
  onBuyFullSet: () => void;
}

const STAT_LABELS: Array<{ key: keyof GameItem['stats']; label: string; suffix?: string }> = [
  { key: 'hp', label: 'HP' },
  { key: 'def', label: 'DEF' },
  { key: 'atk', label: 'ATK' },
  { key: 'sp', label: 'SP' },
  { key: 'vel', label: 'VEL' },
  { key: 'moveSpeed', label: 'Vel. Mov.', suffix: '%' },
];

export function TechVendorModal({
  isOpen,
  gold,
  equippedGear,
  inventory,
  onClose,
  onBuyOffer,
  onBuyFullSet,
}: TechVendorModalProps) {
  if (!isOpen) return null;

  const isPieceOwned = (visualStyle: string | undefined) => {
    if (!visualStyle) return false;
    const equippedMatch = (Object.values(equippedGear) as Array<GameItem | null>).some(
      (it) => it?.visualStyle === visualStyle,
    );
    const invMatch = inventory.some((it) => it.visualStyle === visualStyle);
    return equippedMatch || invMatch;
  };

  const isPieceEquipped = (visualStyle: string | undefined) => {
    if (!visualStyle) return false;
    return (Object.values(equippedGear) as Array<GameItem | null>).some(
      (it) => it?.visualStyle === visualStyle,
    );
  };

  const missingOffers = FUTURISTIC_SHOP_OFFERS.filter(
    (offer) => !isPieceOwned(offer.item.visualStyle),
  );
  const missingTotalCost = missingOffers.reduce((sum, offer) => sum + offer.price, 0);
  const allEquipped = FUTURISTIC_SHOP_OFFERS.every((offer) =>
    isPieceEquipped(offer.item.visualStyle),
  );
  const canAffordMissing = gold >= missingTotalCost;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Armería Futurista de Comandante Nova"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] rounded-2xl bg-[#0c111b] border border-sky-200/35 shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#121927] border-b border-sky-200/20 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-sky-200/90 uppercase">
              <Shield className="w-3.5 h-3.5 text-sky-100" />
              <span>Armería Futurista · Sector Este</span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
              Comandante Nova · Set Aegis Vanguardia
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-2.5 py-1.5 rounded-lg bg-[#090d16] border border-amber-400/35 flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-300" />
              <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-100 tabular-nums">
                {gold.toLocaleString('es-ES')}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Armería Futurista"
              className="w-10 h-10 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600/60 flex items-center justify-center text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Full-Set Quick Equip Banner */}
        <div className="px-4 py-3 bg-[#101724] border-b border-sky-200/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="space-y-0.5">
            <div className="text-xs sm:text-sm font-semibold text-sky-50">
              Blindaje táctico en titanio mate, malla hexagonal y líneas LED blanco hielo
            </div>
            <div className="text-[11px] text-slate-300">
              Cada pieza es mítica, compatible con cualquier clase y admite hasta 3 gemas en la Forja.
            </div>
          </div>

          <button
            type="button"
            disabled={allEquipped || (!canAffordMissing && missingOffers.length > 0)}
            onClick={onBuyFullSet}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 transition-colors border ${
              allEquipped
                ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-200 cursor-default'
                : canAffordMissing || missingOffers.length === 0
                  ? 'bg-sky-100 hover:bg-white text-slate-950 border-white shadow-[0_0_20px_rgba(224,242,254,0.4)] cursor-pointer'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 cursor-not-allowed'
            }`}
          >
            {allEquipped ? (
              <>
                <Check className="w-4 h-4" />
                <span>Set Completo Equipado</span>
              </>
            ) : missingOffers.length === 0 ? (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Equipar Set Completo</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span className="tabular-nums">
                  {missingOffers.length === FUTURISTIC_SHOP_OFFERS.length
                    ? `Set Completo · ${missingTotalCost.toLocaleString('es-ES')} oro`
                    : `Completar Set (${missingOffers.length}) · ${missingTotalCost.toLocaleString('es-ES')} oro`}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Individual Pieces Grid */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-3.5 sm:p-4 space-y-2.5">
          {FUTURISTIC_SHOP_OFFERS.map((offer) => {
            const canAfford = gold >= offer.price;
            const equipped = isPieceEquipped(offer.item.visualStyle);
            const owned = isPieceOwned(offer.item.visualStyle);

            return (
              <div
                key={offer.offerId}
                className="rounded-xl p-3 bg-[#121928] border border-sky-200/20 hover:border-sky-200/45 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[#090d16] border border-sky-200/35 flex items-center justify-center shrink-0">
                    <ItemIcon
                      visualStyle={offer.item.visualStyle}
                      slot={offer.item.slot}
                      className="w-10 h-10"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-sm font-bold text-white">
                        {offer.item.name}
                      </span>
                      {equipped ? (
                        <span className="text-[11px] font-semibold text-emerald-300">
                          Equipado
                        </span>
                      ) : owned ? (
                        <span className="text-[11px] font-semibold text-sky-200">
                          En Mochila
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      {offer.item.description}
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-semibold text-sky-100 tabular-nums">
                      {STAT_LABELS.map(({ key, label, suffix }) => {
                        const val = offer.item.stats[key];
                        if (!val) return null;
                        return (
                          <span key={key}>
                            +{val}
                            {suffix ?? ''} {label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                  <div className="flex items-center gap-1 text-amber-200 font-mono-num text-xs font-bold tabular-nums mr-1">
                    <Coins className="w-3.5 h-3.5 text-amber-300" />
                    <span>{offer.price.toLocaleString('es-ES')}</span>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyOffer(offer, false)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      canAfford
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-600 cursor-pointer'
                        : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
                    }`}
                  >
                    Guardar
                  </button>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyOffer(offer, true)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border transition-colors ${
                      canAfford
                        ? 'bg-sky-200 hover:bg-white text-slate-950 border-white cursor-pointer'
                        : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
                    }`}
                  >
                    Equipar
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
