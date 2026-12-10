import en from "./locales/en.json";

type Messages = { readonly [key: string]: string | Messages };

const messages: Messages = en;

const lookup = (key: string): string => {
  let node: string | Messages | undefined = messages;
  for (const part of key.split(".")) {
    node = typeof node === "object" ? node[part] : undefined;
  }
  if (typeof node !== "string") throw new Error(`Missing translation: ${key}`);
  return node;
};

/** Translated text for `key` (e.g. "myDay.progress"), with `{name}` placeholders filled from `params`. */
export const t = (
  key: string,
  params: Readonly<Record<string, string | number>> = {},
): string =>
  lookup(key).replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
