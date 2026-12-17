import { useRef, useState } from 'react';

interface VirtualJoystickProps {
  joystickRef: { current: { x: number; y: number } };
}

export function VirtualJoystick({ joystickRef }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [engaged, setEngaged] = useState(false);

  const maxRadius = 38;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    joystickRef.current.x = dx / maxRadius;
    joystickRef.current.y = dy / maxRadius;
  };

  const reset = () => {
    activePointerId.current = null;
    setEngaged(false);
    setKnobOffset({ x: 0, y: 0 });
    joystickRef.current.x = 0;
    joystickRef.current.y = 0;
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Joystick táctil de movimiento"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        activePointerId.current = e.pointerId;
        setEngaged(true);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        reset();
      }}
      onPointerCancel={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        reset();
      }}
      className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border border-amber-300/35 bg-[#0f1420]/70 flex items-center justify-center touch-none select-none shadow-lg"
    >
      {/* Crosshair tick guides */}
      <div className="absolute inset-2.5 sm:inset-3 rounded-full border border-white/10 pointer-events-none" />
      <div className="absolute top-2 sm:top-2.5 w-1 h-2 bg-amber-200/35 rounded-full pointer-events-none" />
      <div className="absolute bottom-2 sm:bottom-2.5 w-1 h-2 bg-amber-200/35 rounded-full pointer-events-none" />
      <div className="absolute left-2 sm:left-2.5 h-1 w-2 bg-amber-200/35 rounded-full pointer-events-none" />
      <div className="absolute right-2 sm:right-2.5 h-1 w-2 bg-amber-200/35 rounded-full pointer-events-none" />

      {/* Movable thumb knob */}
      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border transition-colors pointer-events-none flex items-center justify-center ${
          engaged
            ? 'bg-amber-400/90 border-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
            : 'bg-slate-200/25 border-amber-200/50'
        }`}
      >
        <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-white/60" />
      </div>
    </div>
  );
}
