export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0a0a0a",
        fg: "#e8e8e8",
        accent: "#4ade80",
        muted: "#555555",
        danger: "#f87171",
      },
      fontFamily: {
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      maxWidth: {
        column: "680px",
      },
    },
  },
  plugins: [],
};
