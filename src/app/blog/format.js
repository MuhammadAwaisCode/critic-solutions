export const slots = ['image1','image2','image3','image4'];
export const portraits = ['Haris.png','Awais.png','Eysha.png','Nigaar.jpeg','Sana.jpeg'];
export function safeLink(value) {
  if (typeof value !== 'string' || /[\\\s\u0000-\u001f]/.test(value)) return '';
  if (/^\/(?!\/)|^#[\w-]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}
