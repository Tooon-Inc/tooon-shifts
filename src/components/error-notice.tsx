import { Notice } from "@tooon-inc/ui";

export function ErrorNotice({ error }: { error?: string | string[] }) {
  const message = Array.isArray(error) ? error[0] : error;
  if (!message) return null;
  return <Notice tone="red">{message}</Notice>;
}
