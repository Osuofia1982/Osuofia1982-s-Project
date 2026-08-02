import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#16151A",
        paper: "#FAFAF8",
        line: "#E5E3DD",
        muted: "#8a8778",
        border2: "#C9C6BC",
        gold: "#B8905A",
        goldtext: "#8a6738",
        green: "#4B7A5B",
        greentext: "#3c6249",
        red: "#B3452F",
      },
      fontFamily: {
        display: ["Fraunces", "ui-serif", "Georgia", "serif"],
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
