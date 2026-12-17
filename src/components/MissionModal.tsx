import { useState } from 'react';
import { CheckCircle2, Compass, Shield, Sparkles, Swords, X } from 'lucide-react';
import { RARITY_META, RELIC_SENTINEL_HEART } from '../data/items';
import { RescueMissionStatus } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface MissionBoardModalProps {
  isOpen: boolean;
  missionStatus: RescueMissionStatus;
  onAcceptMission: () => void;
  onClose: () => void;
}

export function MissionBoardModal({
  isOpen,
  missionStatus,
  onAcceptMission,
  onClose,
}: MissionBoardModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Misiones del Comandante Rowan"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] rounded-2xl border border-sky-400/50 bg-[#0e1422] shadow-[0_24px_64px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#141d31] border-b border-sky-400/25 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-sky-300 uppercase tracking-wider">
                NPC de Misiones
              </div>
              <h2 className="font-display text-sm sm:text-base font-bold text-amber-100 truncate">
                Comandante Rowan
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Misiones"
            className="w-8 h-8 rounded-lg bg-[#1d2842] border border-sky-400/30 flex items-center justify-center text-slate-300 hover:text-amber-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-4 space-y-3.5">
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            &ldquo;Elid, recibimos una señal de auxilio urgente más allá del umbral norte. Uno de
            nuestros jóvenes escuderos quedó rodeado y resiste apenas con un viejo escudo de hierro
            sin gemas.&rdquo;
          </p>

          {/* Mission Card */}
          <div className="rounded-xl bg-[#152036] border border-sky-400/40 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold text-amber-300">MISIÓN DE RESCATE</div>
                <h3 className="font-display text-sm sm:text-base font-bold text-white">
                  Escudo en las Ruinas del Alba
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${
                  missionStatus === 'completed'
                    ? 'bg-emerald-950/70 text-emerald-300 border-emerald-400/40'
                    : missionStatus === 'accepted'
                      ? 'bg-sky-950/70 text-sky-300 border-sky-400/45'
                      : 'bg-amber-950/70 text-amber-300 border-amber-400/45'
                }`}
              >
                {missionStatus === 'completed'
                  ? 'Completada'
                  : missionStatus === 'accepted'
                    ? 'Portal Abierto'
                    : 'Disponible'}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Cruza el portal de misión que se abrirá en el altar norte. Llega hasta el{' '}
              <strong className="text-sky-200">Escudero Aldric</strong> para que se cubra detrás de
              ti y elimina a los <strong className="text-rose-300">5 monstruos sombríos</strong> que
              lo asedian.
            </p>

            <div className="rounded-lg bg-black/30 border border-white/10 p-2.5 space-y-1 text-[11px] text-slate-200">
              <div className="flex items-center gap-1.5 text-amber-200 font-semibold">
                <Shield className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>Objetivos:</span>
              </div>
              <div>1. Acepta la misión para abrir el Portal de Misión en el norte.</div>
              <div>2. Acércate a Aldric para protegerlo detrás de tu espalda.</div>
              <div>3. Derrota a los 5 monstruos y habla con Aldric por tu recompensa secreta.</div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-amber-200/95 bg-amber-950/30 border border-amber-400/30 rounded-lg px-2.5 py-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                Recompensa: <strong>Reliquia Mítica sorpresa</strong> + 15.000 Oro
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-[#111829] border-t border-slate-800 flex items-center gap-2.5 shrink-0">
          {missionStatus === 'accepted' ? (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>Ir al Portal de Misión (Norte)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onAcceptMission}
              className="flex-1 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Swords className="w-4 h-4" />
              <span>
                {missionStatus === 'completed' ? 'Repetir Misión de Rescate' : 'Aceptar Misión'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

interface RescueDialogueModalProps {
  isOpen: boolean;
  rewardAlreadyOwned: boolean;
  onClaimAndEquip: () => void;
  onClaimToBag: () => void;
  onClose: () => void;
}

export function RescueDialogueModal({
  isOpen,
  rewardAlreadyOwned,
  onClaimAndEquip,
  onClaimToBag,
  onClose,
}: RescueDialogueModalProps) {
  const [step, setStep] = useState<1 | 2>(1);

  if (!isOpen) return null;

  const relic = RELIC_SENTINEL_HEART;
  const rarityStyle = RARITY_META[relic.rarity];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-3 sm:p-4"
      onClick={() => {
        if (step === 2 && rewardAlreadyOwned) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Diálogo con el Escudero Aldric"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] rounded-2xl border border-amber-400/60 bg-[#0f1524] shadow-[0_24px_64px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden text-slate-100"
      >
        {/* Ally Portrait Header */}
        <div className="px-4 py-3 bg-[#162038] border-b border-amber-400/25 flex items-center gap-3 shrink-0">
          <div className="w-12 h-12 rounded-xl bg-sky-950/80 border border-sky-400/50 flex items-center justify-center shrink-0">
            <Shield className="w-6 h-6 text-slate-200" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              <span>¡Rescate Completado!</span>
            </div>
            <h2 className="font-display text-base font-bold text-amber-100 truncate">
              Escudero Aldric
            </h2>
          </div>
        </div>

        {/* Dialogue Content */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-4 space-y-3.5">
          {step === 1 ? (
            <>
              <div className="rounded-xl bg-[#162136] border border-sky-400/30 p-3.5 space-y-2 text-xs sm:text-sm text-slate-100 leading-relaxed">
                <p>
                  &ldquo;¡Gracias por salvarme la vida, <strong className="text-amber-200">Elid</strong>!
                  Mi escudo de hierro ya no aguantaba ni un zarpazo más... Cuando te pusiste frente a
                  mí y me dejaste cubrirme tras tu espalda, supe que iba a sobrevivir.&rdquo;
                </p>
                <p className="text-slate-300">
                  &ldquo;Esas criaturas no eran comunes, pero las barriste a todas sin dudar. Por
                  favor, acepta la reliquia más preciada que custodiaba mi orden... ¡te la has ganado!&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
              >
                Ver la Reliquia de Aldric
              </button>
            </>
          ) : (
            <>
              <p className="text-xs text-slate-300 leading-relaxed">
                Aldric inclina la cabeza en señal de gratitud y coloca un resplandeciente amuleto en
                tus manos:
              </p>

              {/* Surprise Mythic Relic Card */}
              <div
                className={`rounded-xl p-3.5 border ${rarityStyle.borderClass} ${rarityStyle.bgClass} space-y-2.5`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl bg-[#0d1220] border border-amber-400/60 flex items-center justify-center shrink-0">
                    <ItemIcon visualStyle={relic.visualStyle} slot="collar" className="w-12 h-12" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-amber-300 uppercase">
                      Reliquia Sorpresa · Mítico · Collar
                    </div>
                    <h3 className="font-display text-base font-bold text-amber-50 truncate">
                      {relic.name}
                    </h3>
                    <div className="text-[11px] text-sky-200">
                      Visible en 3D brillando en tu pecho al equiparlo
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{relic.description}</p>

                <div className="rounded-lg bg-black/35 border border-white/10 p-2 flex flex-wrap items-center justify-around gap-1.5 text-[11px] font-mono-num tabular-nums font-bold text-amber-200">
                  <span>+{relic.stats.hp} HP</span>
                  <span>+{relic.stats.sp} SP</span>
                  <span>+{relic.stats.atk} ATQ</span>
                  <span>+{relic.stats.def} DEF</span>
                  <span>+{relic.stats.vel} VEL</span>
                  <span className="text-cyan-300">+{relic.stats.moveSpeed}% Vel.Mov</span>
                  <span className="text-pink-300">+{relic.stats.critPct}% Crít</span>
                </div>
              </div>

              {rewardAlreadyOwned ? (
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    onClose();
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm"
                >
                  ¡De nada, Aldric! (+15.000 Oro)
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      onClaimToBag();
                    }}
                    className="min-h-[46px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-slate-700"
                  >
                    Guardar en Mochila
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      onClaimAndEquip();
                    }}
                    className="min-h-[46px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    Recibir y Equipar
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
