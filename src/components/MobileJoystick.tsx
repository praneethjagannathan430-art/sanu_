import { useRef, useState } from 'react';

interface MobileJoystickProps {
  onMove: (x: number, y: number) => void;
}

export function MobileJoystick({ onMove }: MobileJoystickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointer = useRef<number | null>(null);
  const maxRadius = 34;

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
    onMove(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    activePointer.current = null;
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
      className="relative w-24 h-24 rounded-full bg-[#1a1820]/65 border border-[#f2e4d4]/25 flex items-center justify-center touch-none select-none pointer-events-auto"
    >
      <div
        className="w-10 h-10 rounded-full bg-[#f3c38d]/90 shadow-md"
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  );
}
