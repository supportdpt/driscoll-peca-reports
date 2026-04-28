/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: "#050e3d",
        teal: "#00fbf0",
        coral: "#ff557e",
        sky: "#05c3f9",
        mint: "#bfdddb",
        warmgray: "#615856",
      },
      fontFamily: {
        sans: ["DM Sans", "system-ui", "sans-serif"],
        display: ["Sora", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
