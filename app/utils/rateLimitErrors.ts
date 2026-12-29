export type RateLimitDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  reset: number;
};

export class RateLimitExceededError extends Error {
  constructor(public readonly decision: RateLimitDecision) {
    super("Route generation rate limit reached");
    this.name = "RateLimitExceededError";
  }
}

export class RateLimitUnavailableError extends Error {
  constructor() {
    super("Route generation rate limit is temporarily unavailable");
    this.name = "RateLimitUnavailableError";
  }
}
