// Shared default so components don't create a new object on every render.
export const EMPTY_UMAMI_EVENT_DATA: Record<string, string> = {};

export function buildUmamiAttributes(
  umamiEventData?: Record<string, string>,
): Record<string, string> {
  if (!umamiEventData || Object.keys(umamiEventData).length === 0) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(umamiEventData).map(([key, value]) => [
      `data-umami-event-${key}`,
      value,
    ]),
  );
}
