/**
 * CloudClass Motion Tokens Configuration
 * Reference: design.md §12.2
 */

export const motionTokens = {
  durations: {
    instant: 0.1, // 100ms
    fast: 0.16,   // 160ms
    base: 0.24,   // 240ms
    slow: 0.48,   // 480ms
  },
  easings: {
    easeOut: [0.22, 1, 0.36, 1],
    easeInOut: [0.65, 0, 0.35, 1],
    easeIn: [0.64, 0, 0.78, 0],
  },
  stagger: {
    base: 0.06,   // 60ms
    maxItems: 6,
  },
  distances: {
    sm: 8,
    md: 16,
  },
  scalePress: 0.98,
} as const;
