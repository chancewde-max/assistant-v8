/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          50: "#f8f9fc",
          100: "#f0f2f7",
          200: "#e4e7ef",
          300: "#d1d5e0",
          700: "#3d4255",
          800: "#2a2e3d",
          900: "#1a1d29",
          950: "#12141d",
        },
        accent: {
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
        },
      },
    },
  },
  plugins: [],
};
