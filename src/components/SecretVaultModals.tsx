import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  Palette,
  Shield,
  Sparkles,
  Swords,
  Unlock,
  X,
} from 'lucide-react';
import { CLASS_VENDOR_CATALOGS, CLASS_VENDOR_ORDER } from '../data/classShops';
import { FUTURISTIC_SHOP_OFFERS } from '../data/futuristicShop';
import {
  ALL_REENCARNACION_WINGS,
  ALL_ROYAL_CROWNS,
  FULL_GEM_CLASS_WEAPONS,
  GOLD_TRIMMED_SKULL_HOOD,
  RARITY_META,
  RELIC_SENTINEL_HEART,
  SLOT_SHORT_LABELS,
  STARTER_INVENTORY_ITEMS,
  isShieldVisual,
} from '../data/items';
import { CLASS_TRIALS, SUBCLASS_TRIALS, getClassDisplayName } from '../data/quests';
import { createClassSkillBooks } from '../data/skills';
import {
  CharacterClassId,
  ColorblindMode,
  GameItem,
  PlayableClassId,
  SecretVaultNpcId,
  SubclassId,
} from '../types/game';
import { ItemIcon } from './ItemIcon';

const SECRET_CODE = '1994';
const SECRET_WORD = 'MURPHYGAMES';

interface SecretPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}

export function SecretPortalModal({
  isOpen,
  onClose,
  onUnlocked,
}: SecretPortalModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [wordInput, setWordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = codeInput.trim();
    const cleanWord = wordInput.trim();
    if (cleanCode !== SECRET_CODE) {
      setErrorMsg('Código numérico incorrecto. Revisa el sello rúnico.');
      return;
    }
    if (cleanWord !== SECRET_WORD) {
      setErrorMsg('Palabra secreta incorrecta (debe ir exacta en MAYÚSCULAS).');
      return;
    }
    setErrorMsg(null);
    setCodeInput('');
    setWordInput('');
    onUnlocked();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-amber-400/55 bg-slate-950/95 p-5 text-slate-100 shadow-[0_0_45px_rgba(251,191,36,0.22)]">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-lg border border-slate-700 bg-slate-900/80 p-1.5 text-slate-300 transition hover:border-amber-400/60 hover:text-amber-200"
          aria-label="Cerrar"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-300">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300/85">
              Altar Rúnico Oculto
            </p>
            <h2 className="font-display text-lg font-bold text-amber-100">
              Sello del Santuario Secreto
            </h2>
          </div>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-slate-300">
          Ingresa el código numérico y la palabra secreta en <span className="font-bold text-amber-200">MAYÚSCULAS</span> para abrir el portal hacia el Santuario de Pruebas.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-amber-200/90">
              Código Secreto
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Ej. 0000"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 py-2.5 pl-9 pr-3 font-mono-num text-sm text-amber-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-amber-200/90">
              Palabra Secreta (MAYÚSCULAS)
            </label>
            <input
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              value={wordInput}
              onChange={(e) => {
                setWordInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Escribe la palabra en MAYÚSCULAS"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2.5 font-mono text-sm tracking-wide text-amber-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-600 to-yellow-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
            >
              <Unlock className="h-3.5 w-3.5" />
              Invocar Portal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface VaultNpcProfile {
  id: SecretVaultNpcId;
  name: string;
  subtitle: string;
  badge: string;
  accentClass: string;
  classSwitchTarget?: PlayableClassId;
  items: GameItem[];
}

function dedupeItems(list: GameItem[]): GameItem[] {
  const seen = new Set<string>();
  const result: GameItem[] = [];
  for (const item of list) {
    const key = `${item.id}_${item.visualStyle}_${item.requiredClass}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function buildVaultNpcProfile(npcId: SecretVaultNpcId): VaultNpcProfile {
  if (npcId === 'alas') {
    return {
      id: 'alas',
      name: 'Guardiana de Alas',
      subtitle: 'Todas las alas de Reencarnación listas para equipar y probar gratis.',
      badge: 'Colección de Alas',
      accentClass: 'border-sky-400/55 text-sky-200',
      items: dedupeItems(ALL_REENCARNACION_WINGS),
    };
  }

  if (npcId === 'universal') {
    const universalStarter = STARTER_INVENTORY_ITEMS.filter(
      (i) => i.slot !== 'arma1' && i.slot !== 'arma2' && i.slot !== 'alas',
    );
    const futuristicItems = FUTURISTIC_SHOP_OFFERS.map((o) => o.item);
    return {
      id: 'universal',
      name: 'Custodio Universal',
      subtitle: 'Objetos universales equipables por TODAS las clases (incluye la Capucha Sombría de Calavera).',
      badge: 'Equipo Universal',
      accentClass: 'border-amber-400/60 text-amber-200',
      items: dedupeItems([
        GOLD_TRIMMED_SKULL_HOOD,
        ...ALL_ROYAL_CROWNS,
        RELIC_SENTINEL_HEART,
        ...futuristicItems,
        ...universalStarter,
      ]),
    };
  }

  if (npcId === 'armas') {
    const starterWeapons = STARTER_INVENTORY_ITEMS.filter(
      (i) => i.slot === 'arma1' || i.slot === 'arma2',
    );
    const trialWeapons = CLASS_VENDOR_ORDER.map((cid) => CLASS_TRIALS[cid].weaponDrop);
    const classShopWeapons = CLASS_VENDOR_ORDER.flatMap((cid) =>
      CLASS_VENDOR_CATALOGS[cid].weaponItems.map((o) => o.item),
    );
    return {
      id: 'armas',
      name: 'Maestro de Armas',
      subtitle: 'Todas las espadas, escudos, báculos, arcos y rifles del juego clasificados en un solo lugar.',
      badge: 'Arsenal Completo',
      accentClass: 'border-rose-400/55 text-rose-200',
      items: dedupeItems([
        ...FULL_GEM_CLASS_WEAPONS,
        ...starterWeapons,
        ...trialWeapons,
        ...classShopWeapons,
      ]),
    };
  }

  const classId: PlayableClassId = npcId;
  const catalog = CLASS_VENDOR_CATALOGS[classId];
  const trial = CLASS_TRIALS[classId];
  const fullGemWeapon = FULL_GEM_CLASS_WEAPONS.filter((w) => w.requiredClass === classId);
  const skillBooks = createClassSkillBooks(classId);

  return {
    id: classId,
    name: `Archivo de ${catalog.className}`,
    subtitle: `Todos los ítems, armaduras, armas y libros de habilidades creados para la clase ${catalog.className}.`,
    badge: `Clase · ${catalog.className}`,
    accentClass: catalog.badgeClass,
    classSwitchTarget: classId,
    items: dedupeItems([
      GOLD_TRIMMED_SKULL_HOOD,
      ...fullGemWeapon,
      trial.weaponDrop,
      ...catalog.weaponItems.map((o) => o.item),
      ...catalog.armorItems.map((o) => o.item),
      ...skillBooks,
    ]),
  };
}

interface SecretVaultNpcModalProps {
  npcId: SecretVaultNpcId | null;
  playerClass: CharacterClassId;
  playerSubclass: SubclassId | null;
  onClose: () => void;
  onClaimItem: (item: GameItem, equipImmediately: boolean) => void;
  onSwitchTestClass: (classId: PlayableClassId, subclassId: SubclassId | null) => void;
}

export function SecretVaultNpcModal({
  npcId,
  playerClass,
  playerSubclass,
  onClose,
  onClaimItem,
  onSwitchTestClass,
}: SecretVaultNpcModalProps) {
  const [filterText, setFilterText] = useState('');
  const [recentClaimId, setRecentClaimId] = useState<string | null>(null);

  const profile = useMemo(() => (npcId ? buildVaultNpcProfile(npcId) : null), [npcId]);

  if (!npcId || !profile) return null;

  const filteredItems = filterText.trim()
    ? profile.items.filter(
        (it) =>
          it.name.toLowerCase().includes(filterText.trim().toLowerCase()) ||
          it.description.toLowerCase().includes(filterText.trim().toLowerCase()),
      )
    : profile.items;

  const classSubclasses = profile.classSwitchTarget
    ? Object.values(SUBCLASS_TRIALS).filter((s) => s.parentClass === profile.classSwitchTarget)
    : [];

  const handleClaim = (item: GameItem, equipNow: boolean) => {
    onClaimItem(item, equipNow);
    setRecentClaimId(item.id);
    window.setTimeout(() => {
      setRecentClaimId((cur) => (cur === item.id ? null : cur));
    }, 1100);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-2.5 backdrop-blur-sm sm:p-4">
      <div className="relative flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-400/45 bg-slate-950/95 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-4 py-3.5">
          <div>
            <span
              className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${profile.accentClass}`}
            >
              {profile.badge} · Gratis para Pruebas
            </span>
            <h2 className="mt-1 font-display text-lg font-bold text-amber-100">
              {profile.name}
            </h2>
            <p className="text-xs text-slate-400">{profile.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-amber-400/60 hover:text-amber-200"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {profile.classSwitchTarget && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 bg-slate-900/65 px-4 py-2.5">
            <span className="text-[11px] font-semibold text-slate-300">
              Cambiar clase de prueba:
            </span>
            <button
              type="button"
              onClick={() => onSwitchTestClass(profile.classSwitchTarget!, null)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                playerClass === profile.classSwitchTarget && !playerSubclass
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-amber-400/50'
              }`}
            >
              {getClassDisplayName(profile.classSwitchTarget)} Base
            </button>
            {classSubclasses.map((sub) => (
              <button
                key={sub.subclassId}
                type="button"
                onClick={() => onSwitchTestClass(profile.classSwitchTarget!, sub.subclassId)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  playerClass === profile.classSwitchTarget && playerSubclass === sub.subclassId
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-amber-400/50'
                }`}
              >
                {sub.displayName} ({sub.shortRole})
              </button>
            ))}
          </div>
        )}

        <div className="border-b border-slate-800/70 px-4 py-2">
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={`Buscar en ${profile.items.length} objetos...`}
            className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="rpg-scroll flex-1 space-y-2 overflow-y-auto p-3.5">
          {filteredItems.map((item) => {
            const rarity = RARITY_META[item.rarity];
            const isShield = isShieldVisual(item.visualStyle);
            const isUniversal = item.requiredClass === 'sin_clase';
            const justClaimed = recentClaimId === item.id;
            const statsParts: string[] = [];
            if (item.statPercentBonus) statsParts.push(`+${item.statPercentBonus}% TODO`);
            if (item.stats.hp) statsParts.push(`+${item.stats.hp} HP`);
            if (item.stats.sp) statsParts.push(`+${item.stats.sp} SP`);
            if (item.stats.atk) statsParts.push(`+${item.stats.atk} ATQ`);
            if (item.stats.def) statsParts.push(`+${item.stats.def} DEF`);
            if (item.stats.vel) statsParts.push(`+${item.stats.vel} VEL`);
            if (item.stats.critPct) statsParts.push(`+${item.stats.critPct}% CRIT`);

            return (
              <div
                key={`${item.id}_${item.requiredClass}`}
                className={`flex flex-col gap-2.5 rounded-xl border p-3 sm:flex-row sm:items-center ${rarity.borderClass} bg-slate-900/80`}
              >
                <div className="flex items-start gap-3 sm:flex-1">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 p-1">
                    <ItemIcon visualStyle={item.visualStyle} slot={item.slot} className="w-10 h-10" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className={`text-xs font-bold ${rarity.textClass}`}>{item.name}</h3>
                      <span className="rounded border border-slate-700 bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-semibold text-slate-300">
                        {item.itemType === 'skill_book'
                          ? 'Libro de Habilidad'
                          : isShield
                            ? 'Escudo (Bloqueo DEF)'
                            : SLOT_SHORT_LABELS[item.slot]}
                      </span>
                      <span className="rounded border border-slate-700/70 bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-amber-200/90">
                        {isUniversal ? 'Universal' : getClassDisplayName(item.requiredClass)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {item.description}
                    </p>
                    {statsParts.length > 0 && (
                      <p className="mt-1 font-mono-num text-[10px] font-semibold text-emerald-300">
                        {statsParts.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 sm:flex-col sm:items-stretch">
                  <button
                    type="button"
                    onClick={() => handleClaim(item, true)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-amber-400/70 bg-amber-500/20 px-3 py-1.5 text-[11px] font-bold text-amber-100 transition hover:bg-amber-500/35"
                  >
                    {justClaimed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                    ) : item.itemType === 'skill_book' ? (
                      <Sparkles className="h-3.5 w-3.5" />
                    ) : isShield ? (
                      <Shield className="h-3.5 w-3.5" />
                    ) : (
                      <Swords className="h-3.5 w-3.5" />
                    )}
                    {item.itemType === 'skill_book' ? 'Aprender' : 'Equipar ya'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClaim(item, false)}
                    className="rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-slate-500"
                  >
                    Guardar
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

interface ColorblindModeModalProps {
  isOpen: boolean;
  currentMode: ColorblindMode;
  onSelectMode: (mode: ColorblindMode) => void;
  onClose: () => void;
}

const COLORBLIND_OPTIONS: Array<{
  mode: ColorblindMode;
  title: string;
  subtitle: string;
  swatches: [string, string, string];
}> = [
  {
    mode: 'off',
    title: 'Estándar (Desactivado)',
    subtitle: 'Paleta original del santuario sin filtro de daltonización.',
    swatches: ['#ef4444', '#22c55e', '#3b82f6'],
  },
  {
    mode: 'deuteranopia',
    title: 'Deuteranopía (Rojo–Verde · Verde débil)',
    subtitle: 'Separa rojos y verdes con filtro de matriz + barras azul/naranja Okabe-Ito y rayas en enemigos.',
    swatches: ['#0072B2', '#E69F00', '#56B4E9'],
  },
  {
    mode: 'protanopia',
    title: 'Protanopía (Rojo–Verde · Rojo débil)',
    subtitle: 'Refuerza canales rojos hacia tonos ámbar/cian distinguibles + patrones visuales en combate.',
    swatches: ['#0072B2', '#F0E442', '#D55E00'],
  },
  {
    mode: 'tritanopia',
    title: 'Tritanopía (Azul–Amarillo)',
    subtitle: 'Aumenta contraste entre azules, amarillos y rojos con marcadores de forma en barras.',
    swatches: ['#CC79A7', '#009E73', '#E69F00'],
  },
  {
    mode: 'high_contrast',
    title: 'Alto Contraste + Símbolos',
    subtitle: 'Aumenta nitidez general, barras de vida de alto contraste y símbolos [▲] para enemigos.',
    swatches: ['#38BDF8', '#FACC15', '#FB923C'],
  },
];

export function ColorblindModeModal({
  isOpen,
  currentMode,
  onSelectMode,
  onClose,
}: ColorblindModeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-sky-400/50 bg-slate-950/95 p-5 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-sky-400/60 hover:text-sky-200"
          aria-label="Cerrar"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/45 bg-sky-500/15 text-sky-300">
            <Palette className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300/85">
              Accesibilidad Visual
            </p>
            <h2 className="font-display text-lg font-bold text-slate-50">
              Modo Daltónico
            </h2>
          </div>
        </div>

        <p className="mb-3.5 text-xs leading-relaxed text-slate-300">
          Adapta los colores del mundo 3D y las barras de vida/enemigos con filtros de daltonización, paleta segura Okabe-Ito y patrones visuales.
        </p>

        <div className="space-y-2">
          {COLORBLIND_OPTIONS.map((opt) => {
            const active = currentMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => onSelectMode(opt.mode)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-sky-400 bg-sky-500/15 shadow-[0_0_20px_rgba(56,189,248,0.18)]'
                    : 'border-slate-800 bg-slate-900/75 hover:border-slate-600'
                }`}
              >
                <div className="mt-0.5 flex flex-col gap-1">
                  {opt.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="h-2.5 w-2.5 rounded-sm border border-white/25"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100">{opt.title}</span>
                    {active && (
                      <span className="inline-flex items-center gap-1 rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                        <Eye className="h-3 w-3" /> Activo
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{opt.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-sky-400/60 bg-sky-500/20 px-4 py-2 text-xs font-bold text-sky-100 transition hover:bg-sky-500/35"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
