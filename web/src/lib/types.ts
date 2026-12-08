// Tipos de las respuestas del BFF. Se toman de api-js solo como tipos
// (import type se borra en el build: la librería no llega al navegador).
import type {
  GameExtendedAchievementEntityWithUserProgress,
  GameInfoAndUserProgress,
  UserProfile,
  UserRecentAchievement,
  UserRecentlyPlayedGames,
  UserSummary,
} from "@retroachievements/api";

// Campos que la API real devuelve pero api-js 2.10 no tipa (verificado con datos reales).
export type ProfileResponse = {
  profile: UserProfile;
  summary: Omit<UserSummary, "lastGame"> & {
    richPresenceMsgDate?: string | null;
    // Solo viene si se pide recentGamesCount >= 1 (el BFF pide 1).
    lastGame?: (UserSummary["lastGame"] & { consoleName?: string }) | null;
  };
  /** Calculadas en el BFF (server/src/stats.ts). */
  stats?: {
    achievementsHardcore: number;
    achievementsCasual: number;
    gamesStarted: number;
    gamesBeaten: number;
    gamesMastered: number;
    partial: boolean;
  };
};
export type RecentGames = Array<UserRecentlyPlayedGames[number] & { achievementsTotal?: number }>;
export type RecentAchievements = UserRecentAchievement[];

// Verificado con datos reales: los logros bloqueados NO traen dateEarned*
// (api-js los tipa como string obligatorio).
export type GameAchievement = Omit<GameExtendedAchievementEntityWithUserProgress, "dateEarned" | "dateEarnedHardcore"> & {
  dateEarned?: string;
  dateEarnedHardcore?: string;
};
export type GameDetail = Omit<GameInfoAndUserProgress, "achievements"> & {
  achievements: Record<string, GameAchievement>;
};

// Feed (formas propias del BFF, ver server/src/feed.ts)
export type NewSet = {
  gameId: number;
  gameTitle: string;
  gameIcon: string;
  consoleName: string;
  author: string;
  publishedAt: string;
  isRevision: boolean;
};
/** GET /api/games/:id/summary (server/src/feed.ts → loadGameSummary). */
export type GameSummary = {
  gameId: number;
  title: string;
  icon: string;
  consoleName: string;
  consoleIcon: string | null;
  achievements: number;
  points: number;
  retroPoints: number;
};
export type AchievementOfTheWeek = {
  achievement: { id: number; title: string; description: string; points: number; badgeName: string; author: string };
  game: { id: number; title: string };
  consoleName: string;
  startAt: string;
  totalPlayers: number;
  unlocksCount: number;
  unlocksHardcoreCount: number;
  unlockedByYou: boolean;
};
export type NewsItem = { id: string; title: string; summary: string; url: string; publishedAt: string };
