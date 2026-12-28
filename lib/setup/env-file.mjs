// .env 파일의 빈 칸만 채운다. 이미 적힌 값은 바꾸지 않는다.

export function readEnvValue(text, name) {
  const match = text.match(new RegExp(`^[ \\t]*(?:export[ \\t]+)?${name}[ \\t]*=[ \\t]*(.*)$`, "m"));
  if (!match) return "";
  return match[1].trim().replace(/^(['"])(.*)\1$/, "$2").trim();
}

export function fillEmptyEnv(text, defaults) {
  let next = text;
  const filled = [];
  for (const [name, make] of Object.entries(defaults)) {
    if (readEnvValue(next, name)) continue;
    const line = `${name}=${make(next)}`;
    const pattern = new RegExp(`^[ \\t]*(?:export[ \\t]+)?${name}[ \\t]*=.*$`, "m");
    if (pattern.test(next)) next = next.replace(pattern, () => line);
    else next = `${next}${next && !next.endsWith("\n") ? "\n" : ""}${line}\n`;
    filled.push(name);
  }
  return { text: next, filled };
}
