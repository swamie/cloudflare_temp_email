// "Predicted" ranks: the owner's own guess per role while placements are running. Typed by hand, stored on the
// row as JSON ({"tank":{"rank":"Platinum 4","games":3}}), never touched by the rank refresh.
// OverFast calls Champion "ultimate"; both words are accepted and saved as Champion.
export const PREDICT_ROLES = ['tank', 'damage', 'support'] as const;
const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'emerald', 'diamond', 'master', 'grandmaster', 'champion'];

// "platinum 4" -> "Platinum 4"; null when it is not a tier plus division 1-5.
export const parseRank = (text: string): string | null => {
    const m = /^\s*([a-z]+)\s*([1-5])\s*$/i.exec(text);
    if (!m) return null;
    const tier = m[1].toLowerCase() === 'ultimate' ? 'champion' : m[1].toLowerCase();
    if (!TIERS.includes(tier)) return null;
    return tier[0].toUpperCase() + tier.slice(1) + ' ' + m[2];
};

// Request body -> what to store for one role, or an error message. `clear` (or an empty rank) removes the role.
export const parsePrediction = (body: { role?: unknown, rank?: unknown, games?: unknown, clear?: unknown }):
    { role: string, value: { rank: string, games: number } | null } | { error: string } => {
    const role = String(body.role);
    if (!(PREDICT_ROLES as readonly string[]).includes(role)) return { error: 'role must be tank, damage or support' };
    if (body.clear || !body.rank) return { role, value: null };
    const rank = parseRank(String(body.rank));
    if (!rank) return { error: 'Rank must be a tier and a division 1-5, like Platinum 4' };
    const games = Number(body.games ?? 0);
    if (!Number.isInteger(games) || games < 0 || games > 1000) return { error: 'Placement games must be a whole number, 0 or more' };
    return { role, value: { rank, games } };
};
