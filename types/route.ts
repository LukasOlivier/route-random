export enum Mode {
  TIME = "time",
  DISTANCE = "distance",
}

export enum Pace {
  WALKING = "walking",
  RUNNING = "running",
  CYCLING = "cycling",
}

export function isValidPace(value: unknown): value is Pace {
  return Object.values(Pace).includes(value as Pace);
}

export type GeneratedRoute = {
  coordinates: [number, number][];
  distance: number;
  elevationGain?: number;
  waypoints?: [number, number][];
};
