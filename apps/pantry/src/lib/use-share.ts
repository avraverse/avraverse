'use client';

import { useState } from 'react';

/** Opens the phone's share menu or, without one, copies the text. */
export function useShare() {
  const [copied, setCopied] = useState(false);

  const share = async (title: string, text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
      } catch (err) {
        console.error('Error sharing:', err);
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Error copying:', err);
    }
  };

  return { share, copied };
}
