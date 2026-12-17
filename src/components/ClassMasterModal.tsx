import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crosshair,
  Crown,
  Flame,
  ScrollText,
  Shield,
  Sparkles,
  Sword,
  Wand2,
  X,
} from 'lucide-react';
import {
  CLASS_TRIALS,
  PLAYABLE_CLASS_ORDER,
  SUBCLASS_TRIALS,
  formatStatRewards,
  getClassDisplayName,
  getSubclassDisplayName,
  getSubclassesForClass,
} from '../data/quests';
import {
  CharacterClassId,
  ClassQuestState,
  PermanentStats,
  PlayableClassId,
  SubclassId,
} from '../types/game';
import { ItemIcon } from './ItemIcon';

interface ClassMasterModalProps {
  isOpen: boolean;
  gold: number;
  characterClass: CharacterClassId;
  subclass: SubclassId | null;
  completedClasses: PlayableClassId[];
  permanentStats: PermanentStats;
  activeQuest: ClassQuestState | null;
  onClose: () => void;
  onAcceptQuest: (classId: PlayableClassId) => void;
  onAcceptSubclassQuest: (subclassId: SubclassId) => void;
  onCompleteQuest: () => void;
  onAbandonQuest: () => void;
}

function ClassGlyph({ classId, className = 'w-5 h-5' }: { classId: PlayableClassId; className?: string }) {
  switch (classId) {
    case 'caballero':
      return <Sword className={className} />;
    case 'tanque':
      return <Shield className={className} />;
    case 'mago':
      return <Wand2 className={className} />;
    case 'arquero':
      return <Crosshair className={className} />;
    case 'armero':
      return <Flame className={className} />;
  }
}

export function ClassMasterModal({
  isOpen,
  gold,
  characterClass,
  subclass,
  completedClasses,
  permanentStats,
  activeQuest,
  onClose,
  onAcceptQuest,
  onAcceptSubclassQuest,
  onCompleteQuest,
  onAbandonQuest,
}: ClassMasterModalProps) {
  const [selectedClass, setSelectedClass] = useState<PlayableClassId>(
    activeQuest?.classId ?? (characterClass !== 'sin_clase' ? characterClass : 'arquero'),
  );
  const availableSubclasses = getSubclassesForClass(characterClass);
  const [selectedSubclass, setSelectedSubclass] = useState<SubclassId>(
    availableSubclasses[0]?.subclassId ?? 'caballero_escudero',
  );

  if (!isOpen) return null;

  const hasCompletedClassTrial = completedClasses.length > 0;
  const completedClassId: PlayableClassId | null =
    characterClass !== 'sin_clase'
      ? characterClass
      : completedClasses[0] ?? null;
  const completedDef = completedClassId ? CLASS_TRIALS[completedClassId] : null;
  const classSubclasses = completedClassId ? getSubclassesForClass(completedClassId) : [];
  const effectiveSelectedSubclass: SubclassId | null =
    classSubclasses.some((s) => s.subclassId === selectedSubclass)
      ? selectedSubclass
      : classSubclasses[0]?.subclassId ?? null;
  const selectedSubclassDef = effectiveSelectedSubclass
    ? SUBCLASS_TRIALS[effectiveSelectedSubclass]
    : null;
  const unlockedSubclassDef = subclass ? SUBCLASS_TRIALS[subclass] : null;

  const activeTrialDef = activeQuest ? CLASS_TRIALS[activeQuest.classId] : null;
  const activeSubclassDef = activeQuest?.subclassId
    ? SUBCLASS_TRIALS[activeQuest.subclassId]
    : null;
  const isQuestReady = Boolean(activeQuest && activeQuest.progress >= activeQuest.target);
  const selectedDef = CLASS_TRIALS[selectedClass];
  const hasAnyPermanentBonus =
    permanentStats.hp > 0 ||
    permanentStats.sp > 0 ||
    permanentStats.atk > 0 ||
    permanentStats.def > 0 ||
    permanentStats.vel > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Maestro de Clases y Misiones"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] md:max-w-[680px] max-h-[92dvh] rounded-2xl border border-[#564869] bg-[#121117] bg-[radial-gradient(ellipse_at_top,#291d36_0%,#121117_68%)] shadow-[0_24px_64px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden text-[#f3efe6]"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#191622] border-b border-[#372f47] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-display text-sm sm:text-base font-bold text-[#f3dca2] truncate">
              Maestro de Clases · Valerius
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
              aria-label="Cerrar Maestro de Clases"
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
          {/* Current Class & Permanent Bonus Summary */}
          <div className="rounded-xl bg-[#181521] border border-[#332c42] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                <span className="text-[#9f96b0]">Clase actual: </span>
                <span className="font-display font-bold text-amber-300">
                  {getClassDisplayName(characterClass)}
                </span>
              </span>
              {subclass && (
                <span className="px-2 py-0.5 rounded bg-sky-950/75 border border-sky-400/50 text-[11px] font-bold text-sky-200">
                  Subclase: {getSubclassDisplayName(subclass)}
                </span>
              )}
            </div>
            {hasAnyPermanentBonus ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-num tabular-nums text-[11px] font-semibold text-emerald-300">
                <span className="font-sans text-[#9f96b0]">Puntos perm.:</span>
                {formatStatRewards(permanentStats).map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-[#9f96b0]">
                Elige tu clase única y supera la prueba del portal.
              </span>
            )}
          </div>

          {/* 1. ACTIVE QUEST VERIFICATION PANEL */}
          {activeQuest && activeTrialDef ? (
            <div
              className={`rounded-2xl border p-4 space-y-3.5 ${
                isQuestReady
                  ? 'border-emerald-400/65 bg-emerald-950/25'
                  : 'border-fuchsia-400/50 bg-[#1b1528]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${activeTrialDef.accentBorderClass} ${activeTrialDef.accentBgClass} ${activeTrialDef.accentTextClass}`}
                  >
                    <ClassGlyph classId={activeQuest.classId} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-amber-300">
                      {activeSubclassDef
                        ? `Misión Secundaria · Subclase ${activeSubclassDef.displayName} (${activeSubclassDef.shortRole})`
                        : `Misión en curso · Clase ${activeTrialDef.displayName} (${activeTrialDef.alias})`}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#f7f2e8] truncate">
                      {activeQuest.title}
                    </h3>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-num tabular-nums font-bold shrink-0 border ${
                    isQuestReady
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                  }`}
                >
                  {activeQuest.progress}/{activeQuest.target}
                </span>
              </div>

              {/* Objective Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#d6cfe3]">
                    Derrotar {activeQuest.enemyName} (Nv. {activeQuest.monsterLevel ?? 1}) en la Cripta de Pruebas
                  </span>
                  <span className="font-mono-num tabular-nums font-bold text-amber-200">
                    {Math.round((activeQuest.progress / activeQuest.target) * 100)}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#0e0c14] border border-[#322b42] overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-300 ${
                      isQuestReady
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                        : 'bg-gradient-to-r from-fuchsia-600 to-amber-400'
                    }`}
                    style={{
                      width: `${Math.min(100, (activeQuest.progress / activeQuest.target) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Rewards & Weapon Drop Preview */}
              <div className="rounded-xl bg-[#12101a]/90 border border-[#2f293e] p-3 space-y-2">
                <div className="text-[11px] font-semibold text-[#b8aec9]">
                  Recompensa al verificar la misión:
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num tabular-nums font-bold">
                  <span className="text-amber-300 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />+{activeQuest.rewardGold.toLocaleString('es-ES')} oro
                  </span>
                  {formatStatRewards(activeQuest.rewardStats).map((stat) => (
                    <span
                      key={stat}
                      className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-200"
                    >
                      {stat} perm.
                    </span>
                  ))}
                </div>
                {activeSubclassDef ? (
                  <div className="pt-1.5 border-t border-[#282236] text-xs text-sky-200 font-semibold">
                    Desbloqueo de Subclase: {activeSubclassDef.unlockSummary}
                  </div>
                ) : (
                  <div className="pt-1.5 border-t border-[#282236] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-lg bg-[#161c2c] border border-sky-400/40 flex items-center justify-center shrink-0">
                        <ItemIcon
                          visualStyle={activeTrialDef.trialLoanerWeapon.visualStyle}
                          slot={activeTrialDef.trialLoanerWeapon.slot}
                          className="w-7 h-7"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-sky-300 font-semibold">
                          Préstamo (se retira al terminar):
                        </div>
                        <div className="font-bold text-[#e2ddf0] truncate">
                          {activeTrialDef.trialLoanerWeapon.name}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-lg bg-[#1d172a] border border-amber-400/40 flex items-center justify-center shrink-0">
                        <ItemIcon
                          visualStyle={activeTrialDef.weaponDrop.visualStyle}
                          slot={activeTrialDef.weaponDrop.slot}
                          className="w-7 h-7"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-amber-300 font-semibold">
                          Botín definitivo de monstruos:
                        </div>
                        <div className="font-bold text-[#f7f2e8] truncate">
                          {activeTrialDef.weaponDrop.name}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {isQuestReady ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-emerald-200 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      «Excelente trabajo, Elid. Cumpliste todos los requisitos de la prueba.»
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onCompleteQuest}
                    className="w-full min-h-[48px] rounded-xl bg-[#d99b38] hover:bg-[#e8ab45] active:scale-[0.99] text-[#14110b] font-bold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(217,155,56,0.45)] transition-all"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {activeSubclassDef
                        ? `Reclamar Subclase ${activeSubclassDef.displayName}`
                        : 'Reclamar Clase, Puntos Permanentes y Oro'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#cfc6de] leading-relaxed">
                    «Aún no has completado los requisitos ({activeQuest.progress}/{activeQuest.target}).
                    Atraviesa el <strong className="text-fuchsia-300">Portal Dimensional</strong> en el altar norte.»
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex-1 min-h-[44px] rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ScrollText className="w-4 h-4" />
                      <span>Ir al Portal</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAbandonQuest}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#221d2e] hover:bg-[#2d263d] border border-[#3f3752] text-[#c5bbd6] text-xs font-semibold transition-colors"
                    >
                      {activeSubclassDef ? 'Cancelar misión' : 'Cambiar clase'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : hasCompletedClassTrial && completedDef && completedClassId ? (
            /* 2. PERMANENTLY COMPLETED STATE — NO MORE MISSIONS OFFERED */
            <div className="rounded-2xl border border-amber-400/45 bg-[#191522] p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${completedDef.accentBorderClass} ${completedDef.accentBgClass} ${completedDef.accentTextClass}`}
                >
                  <ClassGlyph classId={completedClassId} className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>Misión de Clase Completada</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#f7e7bc] truncate">
                    {completedDef.displayName} · {completedDef.alias}
                  </h3>
                </div>
              </div>

              {unlockedSubclassDef ? (
                <div
                  className={`rounded-xl border p-3.5 space-y-1.5 ${unlockedSubclassDef.accentBorderClass} ${unlockedSubclassDef.accentBgClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold ${unlockedSubclassDef.accentTextClass}`}>
                      Subclase Desbloqueada · {unlockedSubclassDef.shortRole}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                  <div className="font-display text-sm font-bold text-white">
                    {unlockedSubclassDef.displayName}
                  </div>
                  <p className="text-xs text-[#d6cfe3] leading-relaxed">
                    {unlockedSubclassDef.unlockSummary}
                  </p>
                </div>
              ) : classSubclasses.length > 0 && selectedSubclassDef ? (
                <div className="rounded-xl border border-sky-400/45 bg-[#121625] p-3.5 space-y-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Misión Secundaria de Subclase ({completedDef.displayName})
                    </div>
                    <p className="text-xs text-[#cfd6e8] mt-0.5 leading-relaxed">
                      «Al ser ya <strong className="text-amber-300">{completedDef.displayName}</strong>, puedes elegir una especialización de doble mano mediante una prueba secundaria en la Cripta (enemigos Nv. 10).»
                    </p>
                  </div>

                  {classSubclasses.length > 1 && (
                    <div className="grid grid-cols-2 gap-2">
                      {classSubclasses.map((sc) => {
                        const isSel = sc.subclassId === selectedSubclassDef.subclassId;
                        return (
                          <button
                            key={sc.subclassId}
                            type="button"
                            onClick={() => setSelectedSubclass(sc.subclassId)}
                            className={`rounded-xl border p-2.5 text-left transition-all ${
                              isSel
                                ? 'border-amber-400 bg-[#261f16] ring-2 ring-amber-400/35'
                                : 'border-[#33304a] bg-[#171625] hover:border-[#4f4870]'
                            }`}
                          >
                            <div className={`text-[10px] font-bold ${sc.accentTextClass}`}>
                              {sc.shortRole}
                            </div>
                            <div className="font-display text-xs font-bold text-[#f7f2e8] leading-snug mt-0.5">
                              {sc.displayName}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="rounded-xl bg-[#0e101b] border border-[#2a2f47] p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className={`text-[11px] font-bold ${selectedSubclassDef.accentTextClass}`}>
                          {selectedSubclassDef.displayName} · {selectedSubclassDef.shortRole}
                        </div>
                        <h4 className="font-display text-sm font-bold text-[#f7f2e8]">
                          {selectedSubclassDef.questTitle}
                        </h4>
                      </div>
                      <span className="text-xs font-mono-num tabular-nums font-bold text-amber-300 shrink-0 flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5" />+{selectedSubclassDef.rewardGold.toLocaleString('es-ES')}
                      </span>
                    </div>
                    <p className="text-xs text-[#c7c2db] leading-relaxed">
                      {selectedSubclassDef.questDescription}
                    </p>
                    <div className="text-[11px] font-semibold text-sky-200">
                      Desbloquea: {selectedSubclassDef.unlockSummary}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-num tabular-nums font-bold text-emerald-300 pt-1">
                      {formatStatRewards(selectedSubclassDef.rewardStats).map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40"
                        >
                          {s} perm.
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAcceptSubclassQuest(selectedSubclassDef.subclassId)}
                    className="w-full min-h-[46px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.99] text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Aceptar Misión Secundaria y Abrir Portal</span>
                  </button>
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-[#d4cce3] leading-relaxed">
                  «Ya completaste tu misión de ascenso, Elid. Has demostrado tu valía en la Cripta de
                  Pruebas y tu camino como <strong className="text-amber-300">{completedDef.displayName}</strong> está sellado.»
                </p>
              )}

              {/* Permanent Class Bonuses & Signature Weapon Recap */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#110f18] border border-[#2d273c] p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#9e94b0]">
                    Puntos permanentes obtenidos
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs font-mono-num tabular-nums font-bold text-emerald-300">
                    {formatStatRewards(permanentStats).map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-[#110f18] border border-[#2d273c] p-3 flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-lg bg-[#1c1728] border border-amber-400/40 flex items-center justify-center shrink-0">
                    <ItemIcon
                      visualStyle={completedDef.weaponDrop.visualStyle}
                      slot={completedDef.weaponDrop.slot}
                      className="w-8 h-8"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-amber-300">
                      Arma de tu clase
                    </div>
                    <div className="text-xs font-bold text-[#f5f0e6] truncate">
                      {completedDef.weaponDrop.name}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[46px] rounded-xl bg-[#272236] hover:bg-[#322b45] border border-[#4a4061] text-[#f3efe6] font-bold text-xs sm:text-sm transition-colors"
              >
                Volver al Cementerio
              </button>
            </div>
          ) : (
            /* 3. ONE-TIME CLASS SELECTION GRID */
            <>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#d6cee4]">
                  Elige tu clase única y acepta la misión del portal:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PLAYABLE_CLASS_ORDER.map((classId) => {
                    const def = CLASS_TRIALS[classId];
                    const isSelected = selectedClass === classId;
                    return (
                      <button
                        key={classId}
                        type="button"
                        onClick={() => setSelectedClass(classId)}
                        className={`rounded-xl border p-2.5 text-left transition-all active:scale-[0.98] flex flex-col gap-1.5 ${
                          isSelected
                            ? 'border-amber-400 bg-[#272018] ring-2 ring-amber-400/40'
                            : 'border-[#332c42] bg-[#171520] hover:border-[#4c4261] hover:bg-[#1e1b2a]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className={`${def.accentTextClass}`}>
                            <ClassGlyph classId={classId} className="w-4 h-4" />
                          </span>
                          <span className="text-[10px] font-semibold text-[#9d94b0]">
                            Prueba única
                          </span>
                        </div>
                        <div>
                          <div className="font-display text-xs font-bold text-[#f5f0e6] leading-tight">
                            {def.displayName}
                          </div>
                          <div className="text-[10px] text-[#a49bb6] leading-tight">{def.alias}</div>
                        </div>
                        <div className="text-[10px] font-mono-num tabular-nums text-emerald-300/95 truncate">
                          {formatStatRewards(def.rewardStats).slice(0, 2).join(' · ')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SELECTED CLASS TRIAL DETAIL CARD */}
              <div className="rounded-xl bg-[#181522] border border-[#3a324d] p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className={`text-[11px] font-semibold ${selectedDef.accentTextClass}`}>
                      Misión de {selectedDef.displayName} ({selectedDef.alias})
                    </div>
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#f7f2e8]">
                      {selectedDef.questTitle}
                    </h4>
                  </div>
                  <span className="text-xs font-mono-num tabular-nums font-bold text-amber-300 shrink-0 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />+{selectedDef.rewardGold.toLocaleString('es-ES')}
                  </span>
                </div>

                <p className="text-xs text-[#c8bfd8] leading-relaxed">
                  {selectedDef.questDescription}
                </p>

                <div className="space-y-2">
                  {/* Permanent Stat Rewards */}
                  <div className="rounded-lg bg-[#110f18] border border-[#2c263b] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-[#9e94b0]">
                      Puntos permanentes de clase:
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-num tabular-nums font-bold text-emerald-300">
                      {formatStatRewards(selectedDef.rewardStats).map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded bg-emerald-950/55 border border-emerald-500/35"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Temporary Trial Loaner Weapon Preview */}
                    <div className="rounded-lg bg-[#110f18] border border-sky-400/30 px-3 py-2 flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-lg bg-[#141d2e] border border-sky-400/45 flex items-center justify-center shrink-0">
                        <ItemIcon
                          visualStyle={selectedDef.trialLoanerWeapon.visualStyle}
                          slot={selectedDef.trialLoanerWeapon.slot}
                          className="w-8 h-8"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-sky-300">
                          Préstamo al aceptar (temporal):
                        </div>
                        <div className="text-xs font-bold text-[#f7f2e8] truncate">
                          {selectedDef.trialLoanerWeapon.name}
                        </div>
                        <div className="text-[10px] font-mono-num text-sky-200/90 truncate">
                          {formatStatRewards(selectedDef.trialLoanerWeapon.stats).join(' · ')}
                        </div>
                      </div>
                    </div>

                    {/* Monster Weapon Drop Preview */}
                    <div className="rounded-lg bg-[#110f18] border border-amber-400/30 px-3 py-2 flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-lg bg-[#1d172a] border border-amber-400/45 flex items-center justify-center shrink-0">
                        <ItemIcon
                          visualStyle={selectedDef.weaponDrop.visualStyle}
                          slot={selectedDef.weaponDrop.slot}
                          className="w-8 h-8"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-amber-300">
                          Botín de monstruos (te la quedas):
                        </div>
                        <div className="text-xs font-bold text-[#f7f2e8] truncate">
                          {selectedDef.weaponDrop.name}
                        </div>
                        <div className="text-[10px] font-mono-num text-cyan-300 truncate">
                          {formatStatRewards(selectedDef.weaponDrop.stats).join(' · ')}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onAcceptQuest(selectedClass)}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#d99b38] hover:bg-[#e7a944] active:scale-[0.99] text-[#14110b] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Aceptar Misión y Abrir Portal</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
