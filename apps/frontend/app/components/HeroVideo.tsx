"use client";

import { useEffect, useRef, useState } from "react";
import { HERO_VIDEOS } from "../lib/constants";

export type HeroVideoPhase = "video" | "trade-license";

interface HeroVideoProps {
  onPhaseChange?: (phase: HeroVideoPhase) => void;
}

export default function HeroVideo({ onPhaseChange }: HeroVideoProps) {
  const [showTradeLicense, setShowTradeLicense] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    onPhaseChange?.(showTradeLicense ? "trade-license" : "video");
  }, [showTradeLicense, onPhaseChange]);

  useEffect(() => {
    if (!showTradeLicense) return;

    const timer = setTimeout(() => {
      setShowTradeLicense(false);
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        const playPromise = videoRef.current.play?.();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {});
        }
      }
    }, 6000);

    return () => clearTimeout(timer);
  }, [showTradeLicense]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        onEnded={() => setShowTradeLicense(true)}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
          showTradeLicense ? "opacity-0" : "opacity-100"
        }`}
      >
        <source src={HERO_VIDEOS[0]} type="video/mp4" />
      </video>

      {/* Trade license image shown for 6 seconds after video ends */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/rjsc_certificate.jpg"
        alt="STBL RJSC Certificate"
        className={`absolute inset-0 h-full w-full object-contain bg-[#06152d] transition-opacity duration-700 ${
          showTradeLicense ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />

      {/* Dark overlay */}

      <div className="absolute inset-0 bg-black/50" />

      {/* Navy gradient */}

      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(6,21,45,.15) 0%, rgba(6,21,45,.75) 100%)",
        }}
      />

      {/* Red light */}

      <div
        className="absolute"
        style={{
          width: 700,
          height: 700,
          borderRadius: "50%",
          background: "#D32F2F",
          filter: "blur(180px)",
          opacity: 0.12,
          left: -180,
          top: -180,
        }}
      />

      {/* Blue light */}

      <div
        className="absolute"
        style={{
          width: 900,
          height: 900,
          borderRadius: "50%",
          background: "#2563EB",
          filter: "blur(240px)",
          opacity: 0.1,
          right: -240,
          top: 120,
        }}
      />

      {/* Bottom fade */}

      <div className="absolute bottom-0 left-0 right-0 h-72 bg-gradient-to-b from-transparent to-[#07152D]" />
    </div>
  );
}
