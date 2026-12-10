export function hashSeed(input: string | number): number {
  const str = String(input);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeededRng(
  seed: string | number,
  salt: string | number = '',
): () => number {
  const combined = salt === '' ? String(seed) : `${seed}:${salt}`;
  return mulberry32(hashSeed(combined));
}

export function generateRunSeed(): string {
  const part1 = Math.floor(Math.random() * 0xffffffff)
    .toString(36)
    .toUpperCase()
    .padStart(6, '0')
    .slice(0, 6);
  const part2 = (Date.now() & 0xffff).toString(36).toUpperCase().slice(0, 2);
  return `ZTE-${part1}${part2}`;
}

export function getDailyChallengeSeed(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return `DAILY-${parts}`;
}

export function getMultiplayerRoomSeed(roomCode: string): string {
  const cleaned = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `ROOM-${cleaned || 'DEFAULT'}`;
}
