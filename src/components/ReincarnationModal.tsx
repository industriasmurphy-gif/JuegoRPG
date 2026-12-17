import { CheckCircle2, Coins, Lock, ShieldAlert, Sparkles, Swords, X } from 'lucide-react';
import { REINCARNATION_TRIALS } from '../data/reincarnationQuests';
import { REENCARNACION_3_ULTIMATE_SKILL } from '../data/skills';
import { CharacterClassId, ReincarnationTier } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface ReincarnationModalProps {
  tier: ReincarnationTier | null;
  characterClass: CharacterClassId;
  completedReincarnations: ReincarnationTier[];
  onClose: () => void;
  onStartTrial: (tier: ReincarnationTier) => void;
}

export function ReincarnationModal({
  tier,
  characterClass,
  completedReincarnations,
  onClose,
  onStartTrial,
}: ReincarnationModalProps) {
  if (!tier) return null;

  const trial = REINCARNATION_TRIALS[tier];
  const isCompleted = completedReincarnations.includes(tier);
  const needsClass = characterClass === 'sin_clase';
  const prevTier = tier > 1 ? ((tier - 1) as ReincarnationTier) : null;
  const missingPrevTier = prevTier !== null && !completedReincarnations.includes(prevTier);
  const locked = needsClass || missingPrevTier;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={trial.questTitle}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[90dvh] rounded-2xl border-2 border-violet-400/70 bg-[#0d1424] shadow-[0_24px_60px_rgba(6,8,22,0.9)] flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-[#18163a] via-[#24194a] to-[#141d38] border-b border-violet-400/40 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
              {trial.npcTitle}
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
              {trial.npcName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar misión de reencarnación"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-violet-950/90 border border-violet-400/50 font-bold text-violet-200">
              Dificultad: {trial.difficultyLabel}
            </span>
            <span className="font-mono-num text-cyan-300 font-semibold">
              {trial.waves.length} fases · {trial.estimatedDuration}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            {trial.summary}
          </p>

          {/* Wave breakdown */}
          <div className="rounded-xl bg-[#09101f] border border-slate-800 p-3 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Fases de la Prueba
            </div>
            {trial.waves.map((wave, idx) => (
              <div
                key={wave.title}
                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-800/70 last:border-b-0"
              >
                <span className="text-slate-200 font-medium truncate">
                  {idx + 1}. {wave.enemyName}
                </span>
                <span className="font-mono-num text-[11px] text-amber-300 shrink-0">
                  {wave.isBoss ? 'Jefe' : `x${wave.count}`}
                </span>
              </div>
            ))}
          </div>

          {/* Wing Reward Card (Universal for all classes) */}
          <div className="rounded-xl bg-[#121a30] border border-cyan-500/45 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                Recompensa Garantizada (Todas las Clases)
              </span>
              <span className="font-mono-num text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                +{trial.rewardGold.toLocaleString('es-ES')}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#080f1d] border border-violet-400/60 flex items-center justify-center shrink-0">
                <ItemIcon
                  visualStyle={trial.rewardWings.visualStyle}
                  slot="alas"
                  className="w-10 h-10"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {trial.rewardWings.name}
                </div>
                <div className="text-[11px] text-emerald-300 font-mono-num">
                  +{trial.rewardWings.stats.atk ?? 0} ATK · +{trial.rewardWings.stats.hp ?? 0} HP · +{trial.rewardWings.stats.def ?? 0} DEF · +{trial.rewardWings.stats.vel ?? 0} VEL
                </div>
              </div>
            </div>

            {trial.unlocksUltimateSkill && (
              <div className="rounded-lg bg-fuchsia-950/55 border border-fuchsia-400/50 p-2.5 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-fuchsia-300 shrink-0 mt-0.5" />
                <div className="text-[11px] text-fuchsia-100 leading-snug">
                  <strong className="text-amber-300">
                    4ª Habilidad Definitiva Desbloqueada: {REENCARNACION_3_ULTIMATE_SKILL.name}
                  </strong>{' '}
                  — {REENCARNACION_3_ULTIMATE_SKILL.description}
                </div>
              </div>
            )}
          </div>

          {/* Prerequisite lock notice */}
          {locked && (
            <div className="rounded-xl bg-amber-950/60 border border-amber-500/60 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-100">
              <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                {needsClass
                  ? 'Primero habla con el Maestro de Clases Valerius en la plaza central para elegir tu clase antes de entrar a la Arena de Ascensión.'
                  : `Debes completar primero la Prueba de Reencarnación ${prevTier} antes de desafiar este nivel.`}
              </span>
            </div>
          )}

          {isCompleted && !locked && (
            <div className="rounded-xl bg-emerald-950/60 border border-emerald-500/50 px-3 py-2 flex items-center gap-2 text-xs text-emerald-200 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Ya completaste esta prueba y obtuviste tus alas. Puedes repetirla cuando quieras.</span>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="p-3.5 bg-[#090f1d] border-t border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => onStartTrial(tier)}
            className={`flex-1 min-h-[46px] px-4 rounded-xl text-sm font-extrabold border-2 flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${
              locked
                ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                : 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-500 hover:brightness-110 text-white border-violet-200/70 shadow-lg'
            }`}
          >
            {locked ? (
              <>
                <Lock className="w-4 h-4" />
                <span>Requisito Pendiente</span>
              </>
            ) : (
              <>
                <Swords className="w-4 h-4" />
                <span>{isCompleted ? 'Repetir Prueba' : `Iniciar Reencarnación ${tier}`}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
