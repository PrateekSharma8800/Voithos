import type { Config } from "tailwindcss";

/** Tell Tailwind where to look for class names (app + components). */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Voithos dark, Jarvis-inspired theme
        ink: "#070b14",
        panel: "#0d1526",
        glow: "#22d3ee",
      },
    },
  },
  plugins: [],
};
export default config;
