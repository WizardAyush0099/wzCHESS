export type Color = 'w' | 'b';
export type ThemeMode = 'dark' | 'light' | 'system';

export type Classification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'missed-win'
  | 'only-move'
  | 'forced';

export type RatingCategory = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily' | 'puzzle';

export interface RatingEntry {
  rating: number | null;
  games: number;
  peak: number | null;
}

export interface RatingPoint {
  date: string;
  rating: number;
  category: string;
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  avatarColor: string;
  /** Optional shop profile icon glyph (emoji or chess symbol). */
  avatarGlyph?: string | null;
  coverUrl: string | null;
  bio: string;
  country: string;
  experience: 'new' | 'casual' | 'club' | 'advanced';
  playingStyle: 'balanced' | 'aggressive' | 'positional' | 'tactical';
  isPublic: boolean;
  onboardingComplete: boolean;
  joinedAt: string;
  lastSeenAt: string;
  title: string | null;
  xp: number;
}

export interface NotificationPrefs {
  inApp: boolean;
  email: boolean;
  friends: boolean;
  tournaments: boolean;
  messages: boolean;
  achievements: boolean;
  analysis: boolean;
}

export interface Preferences {
  theme: ThemeMode;
  boardTheme: string;
  pieceSet: 'cburnett' | 'merida' | 'alpha';
  showCoordinates: boolean;
  showLegalMoves: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  animations: boolean;
  haptic: boolean;
  autoQueen: boolean;
  premoves: boolean;
  confirmResign: boolean;
  defaultTimeControl: string;
  preferredColor: 'white' | 'black' | 'random';
  showEvalBar: boolean;
  analysisDepth: number;
  multiPV: number;
  autoReview: boolean;
  arrowColor: string;
  fontSize: 'sm' | 'md' | 'lg';
  notifications: NotificationPrefs;
}

export interface PlayerRatings {
  bullet: RatingEntry;
  blitz: RatingEntry;
  rapid: RatingEntry;
  classical: RatingEntry;
  daily: RatingEntry;
  puzzle: RatingEntry;
  variants: Record<string, RatingEntry>;
  history: RatingPoint[];
}

export interface TimeControl {
  id: string;
  label: string;
  category: 'unlimited' | 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily';
  initialSeconds: number | null;
  incrementSeconds: number;
}

export interface MoveRecord {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  uci: string;
  from: string;
  to: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
  timeSpentMs?: number;
  clockMs?: number;
}

export type GameSource = 'computer' | 'bot' | 'local' | 'online-room' | 'online' | 'variant' | 'tournament';

export interface GameRecord {
  id: string;
  userId: string;
  source: GameSource;
  variant: string;
  botId: string | null;
  opponentName: string;
  opponentAvatar: string | null;
  opponentUserId: string | null;
  playerColor: Color;
  playerName: string;
  whiteName: string;
  blackName: string;
  playerRating: number | null;
  opponentRating: number | null;
  result: 'win' | 'loss' | 'draw';
  reason: string;
  pgn: string;
  startFen: string;
  finalFen: string;
  moves: MoveRecord[];
  timeControl: TimeControl;
  rated: boolean;
  durationMs: number;
  createdAt: string;
  openingName: string | null;
  openingEco: string | null;
  accuracy: number | null;
  reviewed: boolean;
}

export interface MoveAnnotation {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number;
  evalAfter: number;
  bestMove: string;
  bestSan: string;
  bestLine: string[];
  secondBestMove: string | null;
  secondBestEval: number | null;
  playedBest: boolean;
  classification: Classification;
  cpLoss: number;
  accuracy: number;
  explanation: string;
  phase: 'opening' | 'middlegame' | 'endgame';
  isSacrifice: boolean;
  timeSpentMs?: number;
}

export interface ClassificationCounts {
  brilliant: number;
  great: number;
  best: number;
  excellent: number;
  good: number;
  book: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
  'missed-win': number;
  'only-move': number;
  forced: number;
}

export interface PhaseAccuracy {
  accuracy: number | null;
  moves: number;
}

export interface ReviewSummary {
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteAvgCpLoss: number;
  blackAvgCpLoss: number;
  whiteEstimatedPerformance: number | null;
  blackEstimatedPerformance: number | null;
  whiteCounts: ClassificationCounts;
  blackCounts: ClassificationCounts;
  opening: { white: PhaseAccuracy; black: PhaseAccuracy };
  middlegame: { white: PhaseAccuracy; black: PhaseAccuracy };
  endgame: { white: PhaseAccuracy; black: PhaseAccuracy };
  evalGraph: { ply: number; eval: number }[];
  totalBrilliant: number;
  totalGreat: number;
  totalBlunders: number;
  totalMistakes: number;
  totalMissedWins: number;
}

export interface GameReview {
  gameId: string;
  userId: string;
  depth: number;
  engine: string;
  createdAt: string;
  moves: MoveAnnotation[];
  summary: ReviewSummary;
}

export interface Highlight {
  id: string;
  userId: string;
  gameId: string;
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  classification: Classification;
  explanation: string;
  bestLine: string[];
  opponentName: string;
  openingName: string | null;
  playedAt: string;
  tags: string[];
  note: string;
  collectionId: string | null;
}

export interface Mistake {
  id: string;
  userId: string;
  gameId: string;
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  classification: 'inaccuracy' | 'mistake' | 'blunder' | 'missed-win';
  cpLoss: number;
  bestMove: string;
  bestSan: string;
  explanation: string;
  opponentName: string;
  openingName: string | null;
  playedAt: string;
  attempts: number;
  solved: boolean;
}

export interface Collection {
  id: string;
  userId: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
}

export interface SavedAnalysis {
  id: string;
  userId: string;
  title: string;
  description: string;
  startFen: string;
  moves: string[];
  comments: Record<string, string>;
  arrows: { from: string; to: string; color: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomBot {
  id: string;
  userId: string;
  name: string;
  avatar: string;
  color: string;
  elo: number;
  style: string;
  aggression: number;
  defense: number;
  tactical: number;
  randomness: number;
  opening: string;
  dialogueStyle: string;
  createdAt: string;
}

export interface PuzzleAttempt {
  id: string;
  userId: string;
  puzzleId: string;
  puzzleRating: number;
  userRatingBefore: number;
  userRatingAfter: number;
  success: boolean;
  timeMs: number;
  mode: string;
  createdAt: string;
}

export interface CoachProgress {
  id: string;
  userId: string;
  coachId: string;
  lessonId: string;
  completedSteps: string[];
  completed: boolean;
  lastActiveAt: string;
}

export interface Repertoire {
  id: string;
  userId: string;
  name: string;
  side: 'white' | 'black';
  openingIds: string[];
  notes: Record<string, string>;
  progress: Record<string, { correct: number; wrong: number; lastPracticedAt: string | null }>;
  createdAt: string;
}

export interface Friendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface Challenge {
  id: string;
  fromUserId: string;
  toUserId: string | null;
  roomCode: string;
  timeControlId: string;
  status: 'open' | 'accepted' | 'declined' | 'expired';
  createdAt: string;
}

export type NotificationType = 'friend' | 'challenge' | 'tournament' | 'message' | 'club' | 'achievement' | 'rating' | 'analysis' | 'system';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface Message {
  id: string;
  fromUserId: string;
  toUserId: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface Club {
  id: string;
  name: string;
  slug: string;
  description: string;
  ownerId: string;
  isPublic: boolean;
  createdAt: string;
}

export interface ClubMember {
  id: string;
  clubId: string;
  userId: string;
  role: 'owner' | 'member';
  joinedAt: string;
}

export type TournamentFormat = 'arena' | 'swiss' | 'round-robin';

export interface Tournament {
  id: string;
  name: string;
  description: string;
  format: TournamentFormat;
  timeControl: TimeControl;
  maxPlayers: number;
  startsAt: string;
  isPublic: boolean;
  createdBy: string;
  clubId: string | null;
  status: 'upcoming' | 'active' | 'completed';
  createdAt: string;
}

export interface TournamentPlayer {
  id: string;
  tournamentId: string;
  userId: string;
  score: number;
  joinedAt: string;
}

export interface TournamentRound {
  id: string;
  tournamentId: string;
  roundNumber: number;
  whiteUserId: string | null;
  blackUserId: string | null;
  whiteScore: number | null;
  blackScore: number | null;
  status: 'pending' | 'reported' | 'bye';
}

export interface Report {
  id: string;
  reporterId: string;
  targetUserId: string | null;
  targetName: string;
  category: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt: string;
}

export interface BlockedUser {
  id: string;
  userId: string;
  blockedUserId: string;
  createdAt: string;
}

export interface AdminAudit {
  id: string;
  adminId: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface Wallet {
  gold: number;
  diamonds: number;
  /** Purchased shop item ids. */
  owned: string[];
  /** Shop item ids waiting in the cart. */
  cart: string[];
  /** missionId -> YYYY-MM-DD of the last claim. */
  missionClaims: Record<string, string>;
}

export interface DB {
  version: number;
  users: UserProfile[];
  wallets: Record<string, Wallet>;
  preferences: Record<string, Preferences>;
  ratings: Record<string, PlayerRatings>;
  games: GameRecord[];
  reviews: Record<string, GameReview>;
  highlights: Highlight[];
  mistakes: Mistake[];
  collections: Collection[];
  savedAnalyses: SavedAnalysis[];
  customBots: CustomBot[];
  puzzleAttempts: PuzzleAttempt[];
  coachProgress: CoachProgress[];
  repertoires: Repertoire[];
  friendships: Friendship[];
  challenges: Challenge[];
  notifications: AppNotification[];
  messages: Message[];
  clubs: Club[];
  clubMembers: ClubMember[];
  tournaments: Tournament[];
  tournamentPlayers: TournamentPlayer[];
  tournamentRounds: TournamentRound[];
  reports: Report[];
  blockedUsers: BlockedUser[];
  unlockedAchievements: { id: string; userId: string; achievementId: string; unlockedAt: string }[];
  adminAudit: AdminAudit[];
  activityLog: { id: string; userId: string; kind: string; label: string; xp: number; createdAt: string }[];
}

export interface EngineLine {
  multipv: number;
  depth: number;
  scoreCp: number | null;
  scoreMate: number | null;
  pv: string[];
}

export interface EngineResult {
  fen: string;
  turn: Color;
  depth: number;
  lines: EngineLine[];
  bestMove: string | null;
  cancelled?: boolean;
}

export interface BotProfile {
  id: string;
  name: string;
  title: string;
  avatar: string;
  image: string;
  accent: string;
  description: string;
  shortBio: string;
  difficulty: string;
  estimatedElo: string;
  style: string;
  personality: string;
  engine: { skill: number; depth: number; movetime?: number; randomness: number; aggression: number };
  intro: string[];
  reactions: {
    start: string[];
    /** Bot reaction when the player makes a big error. */
    userBlunder: string[];
    /** Bot reaction when the player captures a bot piece. */
    userCapture: string[];
    /** Bot reaction when the player gives check. */
    userCheck: string[];
    /** Bot reaction when the player finds a strong move. */
    userGreat: string[];
    /** General mid-game banter and comments. */
    chatter: string[];
    botBlunder: string[];
    botCheck: string[];
    botCapture: string[];
    winning: string[];
    losing: string[];
    endWin: string[];
    endLoss: string[];
    endDraw: string[];
    drawOffer: string[];
  };
}
