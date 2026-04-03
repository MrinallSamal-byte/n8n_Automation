export function getByPath(input: unknown, path: string | undefined) {
  if (!path) {
    return input;
  }

  return path.split(".").reduce<unknown>((current, part) => {
    if (current && typeof current === "object" && part in (current as Record<string, unknown>)) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, input);
}

export function setByPath(target: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split(".");
  const lastPart = parts.pop();

  if (!lastPart) {
    return target;
  }

  let cursor: Record<string, unknown> = target;
  for (const part of parts) {
    if (!(part in cursor) || typeof cursor[part] !== "object" || cursor[part] === null) {
      cursor[part] = {};
    }
    cursor = cursor[part] as Record<string, unknown>;
  }

  cursor[lastPart] = value;
  return target;
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createIdempotencyKey(executionId: string, nodeId: string) {
  return `${executionId}:${nodeId}`;
}

