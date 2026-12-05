import { useRef, useState } from 'react';
import { applyMobileJoystickDeadzone } from '../engine/gameplay';

interface MobileJoystickProps {
  onMove: (x: number, y: number) => void;
}

export function MobileJoystick({ onMove }: MobileJoystickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const activePointer = useRef<number | null>(null);
  const maxRadius = 38;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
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
    setKnob({ x: dx, y: dy });
    // Note: up on screen (negative dy) corresponds to positive forward (+y)
    const shaped = applyMobileJoystickDeadzone(dx / maxRadius, -dy / maxRadius);
    onMove(shaped.x, shaped.y);
  };

  const resetStick = () => {
    activePointer.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      ref={padRef}
      aria-label="Movement joystick"
      data-testid="mobile-joystick"
      onPointerDown={(e) => {
        e.stopPropagation();
        activePointer.current = e.pointerId;
        setActive(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointer.current !== e.pointerId) return;
        e.stopPropagation();
        updateStick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointer.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={resetStick}
      className={`relative w-28 h-28 rounded-full flex items-center justify-center touch-none select-none pointer-events-auto transition-colors ${
        active
          ? 'bg-[#1a1820]/82 border-2 border-[#f3c38d]/75 shadow-[0_0_20px_rgba(243,195,141,0.28)]'
          : 'bg-[#1a1820]/68 border border-[#f2e4d4]/28 shadow-lg'
      }`}
    >
      {/* Subtle cardinal directional ticks */}
      <span className="absolute top-2 w-1 h-1.5 rounded-full bg-[#f2e4d4]/30 pointer-events-none" />
      <span className="absolute bottom-2 w-1 h-1.5 rounded-full bg-[#f2e4d4]/30 pointer-events-none" />
      <span className="absolute left-2 w-1.5 h-1 rounded-full bg-[#f2e4d4]/30 pointer-events-none" />
      <span className="absolute right-2 w-1.5 h-1 rounded-full bg-[#f2e4d4]/30 pointer-events-none" />

      <div
        className={`w-11 h-11 rounded-full shadow-md transition-colors ${
          active ? 'bg-[#f7d09c]' : 'bg-[#f3c38d]/92'
        } border border-[#fff6eb]/45`}
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  );
}
