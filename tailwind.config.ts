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
        vora: {
          primary: "#1e40af",
          secondary: "#0f766e",
          accent: "#f59e0b",
          danger: "#dc2626",
          surface: "#f8fafc",
          elder: {
            bg: "#000000",
            text: "#ffffff",
            accent: "#fbbf24",
          },
        },
      },
      fontSize: {
        "elder-body": "1.25rem",
        "elder-heading": "2rem",
      },
    },
  },
  plugins: [],
};

export default config;
