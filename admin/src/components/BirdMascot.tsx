"use client";

import React from "react";

interface BirdMascotProps {
  hidingEyes: boolean;
  lookingAtEmail: boolean;
}

export function BirdMascot({ hidingEyes, lookingAtEmail }: BirdMascotProps) {
  return (
    <div className="flex justify-center mb-2" aria-hidden="true">
      <svg
        width="108"
        height="96"
        viewBox="0 0 120 108"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft circular backdrop */}
        <circle cx="60" cy="56" r="46" fill="#E8F0FE" />

        {/* Little crest in Google colors */}
        <path d="M56 14C56 8 64 8 64 16" stroke="#EA4335" strokeWidth="4" strokeLinecap="round" />
        <path d="M63 16C67 10 73 14 68 20" stroke="#F9AB00" strokeWidth="3.5" strokeLinecap="round" />

        {/* Bird body */}
        <ellipse cx="60" cy="64" rx="34" ry="32" fill="#4285F4" />
        {/* Belly */}
        <ellipse cx="60" cy="76" rx="22" ry="18" fill="#FFFFFF" />

        {/* Eyes */}
        <circle cx="47" cy="52" r="7.5" fill="#FFFFFF" />
        <circle cx="73" cy="52" r="7.5" fill="#FFFFFF" />
        <circle
          cx={lookingAtEmail ? 48.5 : 47}
          cy={lookingAtEmail ? 54 : 52}
          r="3.6"
          fill="#111827"
          style={{ transition: "all 220ms ease" }}
        />
        <circle
          cx={lookingAtEmail ? 74.5 : 73}
          cy={lookingAtEmail ? 54 : 52}
          r="3.6"
          fill="#111827"
          style={{ transition: "all 220ms ease" }}
        />

        {/* Beak */}
        <path d="M54 60L60 68L66 60H54Z" fill="#F9AB00" />

        {/* Left wing — lifts smoothly over left eye when typing password */}
        <path
          d={
            hidingEyes
              ? "M26 68C24 52 38 43 52 49C55 54 48 61 36 62"
              : "M26 66C18 68 18 82 30 82C36 82 38 74 34 68"
          }
          fill="#2B6EE0"
          stroke="#1D4ED8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transition: "all 260ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />

        {/* Right wing — lifts smoothly over right eye when typing password */}
        <path
          d={
            hidingEyes
              ? "M94 68C96 52 82 43 68 49C65 54 72 61 84 62"
              : "M94 66C102 68 102 82 90 82C84 82 82 74 86 68"
          }
          fill="#2B6EE0"
          stroke="#1D4ED8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transition: "all 260ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
    </div>
  );
}
