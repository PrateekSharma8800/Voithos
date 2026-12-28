import type { Config } from "tailwindcss";

/** Tell Tailwind where to look for class names (app + components). */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Voithos dark, futuristic theme
        ink: "#04070f",
        panel: "#0d1526",
        glow: "#22d3ee",
        tealglow: "#2dd4bf",
      },
      boxShadow: {
        glow: "0 0 24px rgba(34, 211, 238, 0.45)",
        "glow-lg": "0 0 44px rgba(34, 211, 238, 0.55)",
      },
    },
  },
  plugins: [],
};
export default config;
