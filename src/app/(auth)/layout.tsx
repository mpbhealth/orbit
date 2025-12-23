"use client";

import { useEffect, useState } from "react";

/**
 * Championship Auth Layout
 * Immersive split-screen design with animated orbital background
 * Premium glassmorphic aesthetic with dramatic visual impact
 */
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
    <div className="min-h-screen flex bg-[#0a0d14] overflow-hidden">
      {/* === LEFT PANEL: Immersive Orbital Animation === */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-[55%] relative items-center justify-center">
        {/* Deep space gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0a0d14] via-[#0f1419] to-[#0a0d14]" />
        
        {/* Animated gradient orbs */}
        <div className="absolute inset-0 overflow-hidden">
          {/* Primary cyan orb */}
          <div 
            className="absolute w-[600px] h-[600px] rounded-full blur-[120px] opacity-30"
            style={{
              background: 'radial-gradient(circle, rgba(34, 211, 238, 0.4) 0%, transparent 70%)',
              top: '10%',
              left: '20%',
              animation: 'float-orb-1 15s ease-in-out infinite',
            }}
          />
          {/* Secondary violet orb */}
          <div 
            className="absolute w-[500px] h-[500px] rounded-full blur-[100px] opacity-25"
            style={{
              background: 'radial-gradient(circle, rgba(139, 92, 246, 0.5) 0%, transparent 70%)',
              bottom: '15%',
              right: '10%',
              animation: 'float-orb-2 18s ease-in-out infinite',
            }}
          />
          {/* Tertiary teal accent */}
          <div 
            className="absolute w-[300px] h-[300px] rounded-full blur-[80px] opacity-20"
            style={{
              background: 'radial-gradient(circle, rgba(20, 184, 166, 0.5) 0%, transparent 70%)',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              animation: 'pulse-orb 8s ease-in-out infinite',
            }}
          />
        </div>

        {/* Orbital rings container */}
        <div className="relative w-[500px] h-[500px] xl:w-[600px] xl:h-[600px]">
          {/* Outer ring */}
          <div 
            className="absolute inset-0 rounded-full border border-cyan-500/20"
            style={{ animation: 'orbit-slow 40s linear infinite' }}
          >
            <div className="absolute w-3 h-3 bg-cyan-400 rounded-full shadow-[0_0_20px_rgba(34,211,238,0.8)] -top-1.5 left-1/2 -translate-x-1/2" />
          </div>
          
          {/* Middle ring */}
          <div 
            className="absolute inset-[60px] rounded-full border border-violet-500/25"
            style={{ animation: 'orbit-reverse 30s linear infinite' }}
          >
            <div className="absolute w-2.5 h-2.5 bg-violet-400 rounded-full shadow-[0_0_15px_rgba(139,92,246,0.8)] -top-1 left-1/2 -translate-x-1/2" />
            <div className="absolute w-2 h-2 bg-violet-300/60 rounded-full shadow-[0_0_10px_rgba(139,92,246,0.6)] top-1/2 -right-1 -translate-y-1/2" />
          </div>
          
          {/* Inner ring */}
          <div 
            className="absolute inset-[120px] rounded-full border border-teal-500/30"
            style={{ animation: 'orbit-slow 20s linear infinite' }}
          >
            <div className="absolute w-2 h-2 bg-teal-400 rounded-full shadow-[0_0_12px_rgba(20,184,166,0.8)] bottom-0 left-1/2 -translate-x-1/2 translate-y-1" />
          </div>

          {/* Central core */}
          <div className="absolute inset-[180px] xl:inset-[220px] flex items-center justify-center">
            <div className="relative">
              {/* Glowing core */}
              <div 
                className="w-32 h-32 xl:w-40 xl:h-40 rounded-full"
                style={{
                  background: 'radial-gradient(circle, rgba(34, 211, 238, 0.15) 0%, rgba(139, 92, 246, 0.1) 50%, transparent 70%)',
                  animation: 'core-pulse 4s ease-in-out infinite',
                }}
              />
              {/* Logo container */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative">
                  <svg 
                    viewBox="0 0 100 100" 
                    className="w-16 h-16 xl:w-20 xl:h-20"
                    style={{ animation: 'logo-float 6s ease-in-out infinite' }}
                  >
                    {/* Orbit ring icon */}
                    <ellipse 
                      cx="50" cy="50" rx="35" ry="12" 
                      fill="none" 
                      stroke="url(#orbitGradient)" 
                      strokeWidth="2"
                      transform="rotate(-25 50 50)"
                    />
                    <ellipse 
                      cx="50" cy="50" rx="35" ry="12" 
                      fill="none" 
                      stroke="url(#orbitGradient2)" 
                      strokeWidth="1.5"
                      transform="rotate(25 50 50)"
                      opacity="0.6"
                    />
                    {/* Center dot */}
                    <circle cx="50" cy="50" r="8" fill="url(#coreGradient)" />
                    <circle cx="50" cy="50" r="4" fill="#22d3ee" opacity="0.9" />
                    <defs>
                      <linearGradient id="orbitGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.8" />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.3" />
                      </linearGradient>
                      <linearGradient id="orbitGradient2" x1="100%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.6" />
                        <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.2" />
                      </linearGradient>
                      <radialGradient id="coreGradient">
                        <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.1" />
                      </radialGradient>
                    </defs>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Starfield particles */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {mounted && Array.from({ length: 50 }).map((_, i) => (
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

        {/* Brand text */}
        <div 
          className={`absolute bottom-12 left-12 transition-all duration-1000 ${
            mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          <h1 className="text-5xl xl:text-6xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-cyan-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              MPB
            </span>
            <span className="text-white/90 ml-3">Orbit</span>
          </h1>
          <p className="mt-3 text-lg text-slate-400 max-w-md font-light tracking-wide">
            Your mission control center for healthcare excellence
          </p>
        </div>

        {/* Decorative grid overlay */}
        <div 
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(34, 211, 238, 0.5) 1px, transparent 1px),
              linear-gradient(90deg, rgba(34, 211, 238, 0.5) 1px, transparent 1px)
            `,
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      {/* === RIGHT PANEL: Auth Form === */}
      <div className="flex-1 flex flex-col items-center justify-center relative px-6 py-12 lg:px-12 xl:px-20">
        {/* Gradient background for right panel */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0f1419] via-[#111827] to-[#0f1419]" />
        
        {/* Subtle glow effects */}
        <div className="absolute top-0 right-0 w-[400px] h-[400px] rounded-full blur-[150px] opacity-10 bg-cyan-500" />
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] rounded-full blur-[120px] opacity-10 bg-violet-500" />

        {/* Mobile logo (shown only on mobile) */}
        <div 
          className={`lg:hidden mb-10 flex flex-col items-center transition-all duration-700 ${
            mounted ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
          }`}
        >
          <div className="relative mb-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <svg viewBox="0 0 100 100" className="w-10 h-10">
                <ellipse 
                  cx="50" cy="50" rx="30" ry="10" 
                  fill="none" 
                  stroke="white" 
                  strokeWidth="3"
                  transform="rotate(-25 50 50)"
                  opacity="0.9"
                />
                <circle cx="50" cy="50" r="6" fill="white" />
              </svg>
            </div>
          </div>
          <h1 className="text-3xl font-bold">
            <span className="bg-gradient-to-r from-cyan-400 to-teal-300 bg-clip-text text-transparent">MPB</span>
            <span className="text-white ml-2">Orbit</span>
          </h1>
        </div>

        {/* Auth form container */}
        <div 
          className={`w-full max-w-[420px] relative z-10 transition-all duration-700 delay-100 ${
            mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
          }`}
        >
          {children}
        </div>

        {/* Footer */}
        <div 
          className={`absolute bottom-6 left-0 right-0 text-center transition-all duration-700 delay-200 ${
            mounted ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} MPB Health. All rights reserved.
          </p>
        </div>
      </div>

      {/* Animation keyframes */}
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
        
        @keyframes core-pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.08); opacity: 0.85; }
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
