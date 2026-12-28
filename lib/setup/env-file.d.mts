export function readEnvValue(text: string, name: string): string;
export function fillEmptyEnv(
  text: string,
  defaults: Record<string, (current: string) => string>,
): { text: string; filled: string[] };
