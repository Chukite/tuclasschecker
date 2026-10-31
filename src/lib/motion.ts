export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
export const SPRING_DURATION = 720;
const DAMPING = .78;
const FREQUENCY = 17.5;
const DECAY = DAMPING * FREQUENCY;
const OSCILLATION = FREQUENCY * Math.sqrt(1 - DAMPING * DAMPING);

export type SpringValue = { value: number; velocity: number };

/** Exact damped-spring solution; velocity survives a change of destination. */
export function advanceSpring(current: SpringValue, target: number, seconds: number): SpringValue {
  const displacement = current.value - target;
  const coefficient = (current.velocity + DECAY * displacement) / OSCILLATION;
  const decay = Math.exp(-DECAY * seconds);
  const cosine = Math.cos(OSCILLATION * seconds);
  const sine = Math.sin(OSCILLATION * seconds);
  return {
    value: target + decay * (displacement * cosine + coefficient * sine),
    velocity: decay * (
      (coefficient * OSCILLATION - DECAY * displacement) * cosine
      - (displacement * OSCILLATION + DECAY * coefficient) * sine
    ),
  };
}

/** The response used by the OTP morph and the site's CSS spring curve. */
export function springProgress(milliseconds: number) {
  if (milliseconds <= 0) return 0;
  if (milliseconds >= SPRING_DURATION) return 1;
  return advanceSpring({ value: 0, velocity: 0 }, 1, milliseconds / 1000).value;
}

export function springKeyframes(render: (progress: number, milliseconds: number) => Keyframe): Keyframe[] {
  return Array.from({ length: 49 }, (_, index) => {
    const offset = index / 48;
    const milliseconds = offset * SPRING_DURATION;
    return { ...render(springProgress(milliseconds), milliseconds), offset };
  });
}
