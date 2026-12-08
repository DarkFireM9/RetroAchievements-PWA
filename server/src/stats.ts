// Estadísticas del perfil que RA no da directo: se suman a partir de
// getUserCompletionProgress (una fila por juego empezado).
// Verificado contra el sitio con una cuenta real: 30 logros, 6 casual, 0/6 terminados.
import { getUserCompletionProgress, type buildAuthorization } from "@retroachievements/api";

type Auth = ReturnType<typeof buildAuthorization>;

export type UserStats = {
  achievementsHardcore: number;
  /** Logros solo en casual (softcore): total desbloqueados menos los hardcore. */
  achievementsCasual: number;
  gamesStarted: number;
  /** Juegos con premio de terminado o superior (beaten, completed, mastered). */
  gamesBeaten: number;
  gamesMastered: number;
  /** true si se cortó la paginación (cuentas con muchísimos juegos). */
  partial: boolean;
};

const PAGE = 500; // máximo que acepta el endpoint por llamada
const MAX_PAGES = 10; // tope de seguridad: 5000 juegos

export async function loadUserStats(auth: Auth, username: string): Promise<UserStats> {
  const s: UserStats = { achievementsHardcore: 0, achievementsCasual: 0, gamesStarted: 0, gamesBeaten: 0, gamesMastered: 0, partial: false };
  let offset = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await getUserCompletionProgress(auth, { username, count: PAGE, offset });
    for (const g of res.results) {
      s.gamesStarted++;
      s.achievementsHardcore += g.numAwardedHardcore ?? 0;
      s.achievementsCasual += Math.max(0, (g.numAwarded ?? 0) - (g.numAwardedHardcore ?? 0));
      const kind = g.highestAwardKind ?? "";
      if (/beaten|completed|mastered/.test(kind)) s.gamesBeaten++;
      if (kind === "mastered" || kind === "completed") s.gamesMastered++;
    }
    offset += res.results.length;
    if (res.results.length < PAGE || offset >= res.total) return s;
  }
  s.partial = true;
  return s;
}
