import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          black: "#050505",
          dark: "#0a0a0a",
          card: "#111111",
          border: "#1a1a1a",
          green: "#00e676",
          "green-dim": "#00c853",
          "green-glow": "rgba(0, 230, 118, 0.15)",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Inter", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "grid-pattern":
          "linear-gradient(rgba(0,230,118,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,230,118,0.03) 1px, transparent 1px)",
      },
      backgroundSize: {
        grid: "40px 40px",
      },
      boxShadow: {
        "green-glow": "0 0 20px rgba(0, 230, 118, 0.25)",
        "green-glow-lg": "0 0 40px rgba(0, 230, 118, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
