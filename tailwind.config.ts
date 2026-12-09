import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#022776",
          900: "#022776",
          950: "#01184A",
        },
        ocean: {
          DEFAULT: "#087FC2",
          50: "#F3F8FC",
          100: "#E3F1FA",
          500: "#087FC2",
          600: "#0668A0",
          700: "#05517C",
        },
        magenta: {
          DEFAULT: "#D4147A",
          50: "#FDF2F8",
          100: "#FCE7F3",
          600: "#D4147A",
          700: "#B01065",
        },
        brand: {
          50: "#F3F8FC",
          100: "#E1F0FA",
          200: "#BAE0F5",
          300: "#82C8EE",
          400: "#3FA9E0",
          500: "#087FC2",
          600: "#0668A0",
          700: "#044C78",
          800: "#033659",
          900: "#022776",
          950: "#01184A",
        },
        cyan: {
          400: "#3FA9E0",
          500: "#087FC2",
          600: "#0668A0",
        },
      },
    },
  },
  plugins: [],
};
export default config;
