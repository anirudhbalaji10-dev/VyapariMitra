export const toast = (m: string) => window.dispatchEvent(new CustomEvent('vm-toast', { detail: m }));
