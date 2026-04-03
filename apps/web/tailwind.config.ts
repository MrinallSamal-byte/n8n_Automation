import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        background: "#f6efe6",
        foreground: "#1f1d1a",
        panel: "#fffaf2",
        ink: "#1f1d1a",
        accent: "#cf5c36",
        accentSoft: "#f2c8b6",
        success: "#3f7d20",
        warning: "#b7791f",
        danger: "#b83232",
        muted: "#7a7063",
        line: "#d7c8b6"
      },
      fontFamily: {
        sans: ["var(--font-space-grotesk)"],
        mono: ["var(--font-ibm-plex-mono)"]
      },
      boxShadow: {
        panel: "0 18px 64px rgba(57, 39, 17, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;

