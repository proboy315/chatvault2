import React, { useState, useRef, MouseEvent } from "react";

interface TiltCardProps {
  children: React.ReactNode;
  maxTilt?: number; // max tilt in degrees
  scale?: number;   // hover scale
  perspective?: number;
  className?: string;
  style?: React.CSSProperties;
  key?: any;
  onClick?: (e: any) => void;
}

export default function TiltCard({
  children,
  className = "",
  maxTilt = 12,
  scale = 1.03,
  perspective = 1000,
  ...props
}: TiltCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({
    transform: `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) translateZ(0px) scale(1)`,
    transition: "transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.5s cubic-bezier(0.16, 1, 0.3, 1)",
  });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    // Calculate mouse position relative to the center of the card (-0.5 to 0.5)
    const relativeX = (e.clientX - rect.left) / width - 0.5;
    const relativeY = (e.clientY - rect.top) / height - 0.5;

    // Calculate rotation angles (X rotation depends on Y mouse position, and vice-versa)
    const rotateX = -relativeY * maxTilt;
    const rotateY = relativeX * maxTilt;

    // Subtle 3D translate effect on hover
    setTiltStyle({
      transform: `perspective(${perspective}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(12px) scale(${scale})`,
      transition: "transform 0.15s ease-out, box-shadow 0.15s ease-out",
      boxShadow: "0 35px 65px -15px rgba(0, 0, 0, 0.16), 0 8px 16px -4px rgba(0, 0, 0, 0.1)",
    });
  };

  const handleMouseLeave = () => {
    // Reset to center on leave with smooth easing
    setTiltStyle({
      transform: `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) translateZ(0px) scale(1)`,
      transition: "transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.6s cubic-bezier(0.16, 1, 0.3, 1)",
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={tiltStyle}
      className={`relative transform-gpu will-change-transform ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
