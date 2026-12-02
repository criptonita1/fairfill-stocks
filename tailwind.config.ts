import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#10140f",
        panel: "#171d18",
        panel2: "#1e2620",
        line: "#2c382f",
        lime: "#dff56a",
        mint: "#7dffa1",
        amber: "#f0b45a",
        coral: "#ff6d57",
        paper: "#e7f0e4",
        mute: "#93a396",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 20px 50px rgba(0,0,0,0.28)",
      },
    },
  },
  plugins: [],
};

export default config;
