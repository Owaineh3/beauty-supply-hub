import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#FDFBF7",
          100: "#FAF6EE",
          200: "#F3EBDA",
          300: "#E9DCC3",
        },
        charcoal: {
          900: "#211D1B",
          800: "#2E2925",
          700: "#443C36",
          600: "#5C524A",
          500: "#786C62",
        },
        accent: {
          50: "#FBF1EC",
          100: "#F4DACB",
          300: "#D9A17E",
          500: "#B5652F",
          600: "#9A5326",
          700: "#7C421F",
        },
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "Segoe UI", "Helvetica Neue", "Arial", "sans-serif"],
        serif: ["Georgia", "Cambria", "Times New Roman", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(33,29,27,0.06), 0 4px 16px rgba(33,29,27,0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
