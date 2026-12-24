export default function ActionError({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p
      role="alert"
      className="mt-2 rounded-lg border border-[var(--color-warn-border)] bg-red-50 px-3 py-2 text-sm text-[var(--color-warn-text)]"
    >
      {text}
    </p>
  );
}
