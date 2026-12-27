export const SCORE_LEVELS = [1, 2, 3, 4, 5] as const;

export const RUBRIC = {
  vulnerability: {
    label: "Vulnerability",
    prompt: "How exposed is the incumbent's hold?",
    levels: [
      "Barely exposed",
      "Some friction",
      "A real opening",
      "A weak hold",
      "Ready to move",
    ],
  },
  access: {
    label: "Access",
    prompt: "How far in can we get?",
    levels: ["No path in", "A name", "A meeting", "A coach inside", "The economic buyer"],
  },
  prize: {
    label: "Prize",
    prompt: "How much is the position worth winning?",
    levels: ["Small", "Modest", "Meaningful", "Large", "Must-win"],
  },
} as const;
