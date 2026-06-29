/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1A1A2E",
        slate: "#16213E",
        accent: "#0F3460",
        teal: "#00B4D8",
        "on-track": "#22C55E",
        behind: "#F59E0B",
        "at-risk": "#F97316",
        critical: "#EF4444",
        surface: "#F8FAFC",
        muted: "#64748B",
      },
      fontFamily: {
        display: ["'IBM Plex Sans'", "sans-serif"],
        body: ["'Inter'", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
    },
  },
  plugins: [],
}
