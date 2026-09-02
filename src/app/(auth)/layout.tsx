"use client";

import { useEffect, useState } from "react";
import { AryxLogo } from "@/components/brand/aryx-logo";
import { ARYX_BRAND } from "@/lib/aryx-brand";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen flex bg-[#0B0B0D] overflow-hidden">
      <div className="hidden lg:flex lg:w-1/2 xl:w-[55%] relative items-center justify-center">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B0B0D] via-[#0D0D0D] to-[#1A1A1A]" />

        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute w-[600px] h-[600px] rounded-full blur-[120px] opacity-30"
            style={{
              background: "radial-gradient(circle, rgba(255, 90, 31, 0.45) 0%, transparent 70%)",
              top: "10%",
              left: "20%",
              animation: "float-orb-1 15s ease-in-out infinite",
            }}
          />
          <div
            className="absolute w-[500px] h-[500px] rounded-full blur-[100px] opacity-25"
            style={{
              background: "radial-gradient(circle, rgba(255, 195, 0, 0.4) 0%, transparent 70%)",
              bottom: "15%",
              right: "10%",
              animation: "float-orb-2 18s ease-in-out infinite",
            }}
          />
          <div
            className="absolute w-[300px] h-[300px] rounded-full blur-[80px] opacity-20"
            style={{
              background: "radial-gradient(circle, rgba(255, 122, 0, 0.5) 0%, transparent 70%)",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              animation: "pulse-orb 8s ease-in-out infinite",
            }}
          />
        </div>

        <div className="relative w-[500px] h-[500px] xl:w-[600px] xl:h-[600px]">
          <div
            className="absolute inset-0 rounded-full border border-[#FF5A1F]/25"
            style={{ animation: "orbit-slow 40s linear infinite" }}
          >
            <div className="absolute w-3 h-3 bg-[#FF5A1F] rounded-full shadow-[0_0_20px_rgba(255,90,31,0.8)] -top-1.5 left-1/2 -translate-x-1/2" />
          </div>
          <div
            className="absolute inset-[60px] rounded-full border border-[#FFC300]/25"
            style={{ animation: "orbit-reverse 30s linear infinite" }}
          >
            <div className="absolute w-2.5 h-2.5 bg-[#FFC300] rounded-full shadow-[0_0_15px_rgba(255,195,0,0.8)] -top-1 left-1/2 -translate-x-1/2" />
            <div className="absolute w-2 h-2 bg-[#FF7A00]/70 rounded-full shadow-[0_0_10px_rgba(255,122,0,0.6)] top-1/2 -right-1 -translate-y-1/2" />
          </div>
          <div
            className="absolute inset-[120px] rounded-full border border-[#FF7A00]/30"
            style={{ animation: "orbit-slow 20s linear infinite" }}
          >
            <div className="absolute w-2 h-2 bg-[#FF7A00] rounded-full shadow-[0_0_12px_rgba(255,122,0,0.8)] bottom-0 left-1/2 -translate-x-1/2 translate-y-1" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div style={{ animation: "logo-float 6s ease-in-out infinite" }}>
              <AryxLogo size="xl" variant="light" />
            </div>
          </div>
        </div>

        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {mounted &&
            Array.from({ length: 50 }).map((_, i) => (
              <div
                key={i}
                className="absolute w-px h-px bg-white rounded-full"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  opacity: Math.random() * 0.5 + 0.2,
                  animation: `twinkle ${Math.random() * 3 + 2}s ease-in-out infinite`,
                  animationDelay: `${Math.random() * 2}s`,
                }}
              />
            ))}
        </div>

        <div
          className={`absolute bottom-12 left-12 transition-all duration-1000 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <p className="text-lg text-zinc-400 max-w-md font-light tracking-wide">
            Project management built for operators.
          </p>
        </div>

        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255, 90, 31, 0.5) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255, 90, 31, 0.5) 1px, transparent 1px)
            `,
            backgroundSize: "60px 60px",
          }}
        />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center relative px-6 py-12 lg:px-12 xl:px-20">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0D0D0D] via-[#111111] to-[#0B0B0D]" />
        <div className="absolute top-0 right-0 w-[400px] h-[400px] rounded-full blur-[150px] opacity-10 bg-[#FF5A1F]" />
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] rounded-full blur-[120px] opacity-10 bg-[#FFC300]" />

        <div
          className={`lg:hidden mb-10 flex flex-col items-center transition-all duration-700 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
          }`}
        >
          <AryxLogo size="lg" variant="light" />
        </div>

        <div
          className={`w-full max-w-[420px] relative z-10 transition-all duration-700 delay-100 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          {children}
        </div>

        <div
          className={`absolute bottom-6 left-0 right-0 text-center transition-all duration-700 delay-200 ${
            mounted ? "opacity-100" : "opacity-0"
          }`}
        >
          <p className="text-xs text-zinc-500">
            © {new Date().getFullYear()} {ARYX_BRAND.copyright}. All rights reserved.
          </p>
        </div>
      </div>

      <style jsx>{`
        @keyframes orbit-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes orbit-reverse {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes float-orb-1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          25% { transform: translate(30px, -20px) scale(1.05); }
          50% { transform: translate(-20px, 30px) scale(0.95); }
          75% { transform: translate(-30px, -10px) scale(1.02); }
        }
        @keyframes float-orb-2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(-40px, 20px) scale(1.03); }
          66% { transform: translate(30px, -30px) scale(0.97); }
        }
        @keyframes pulse-orb {
          0%, 100% { opacity: 0.2; transform: translate(-50%, -50%) scale(1); }
          50% { opacity: 0.35; transform: translate(-50%, -50%) scale(1.1); }
        }
        @keyframes logo-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes twinkle {
          0%, 100% { opacity: 0.2; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.2); }
        }
      `}</style>
    </div>
  );
}
