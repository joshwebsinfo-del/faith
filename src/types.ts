export type Difficulty = 'Easy' | 'Medium' | 'Hard' | 'Champion';

export type PlayerTitle =
  | 'Scripture Student'
  | 'Disciple'
  | 'Bible Warrior'
  | 'Kingdom Champion'
  | 'Faith Legend';

export type GameMode =
  | 'quick_quiz'
  | 'scripture_hunt'
  | 'resurrection_quest'
  | 'kings_challenge'
  | 'matthew_marathon'
  | 'faith_substance'
  | 'team_battle'
  | 'championship';

export interface Question {
  id: string;
  category: string;
  questionText: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctOption: 'A' | 'B' | 'C' | 'D';
  reference: string;
  explanation: string;
  difficulty: Difficulty;
}

export interface Player {
  id: string;
  name: string;
  score: number;
  streak: number;
  maxStreak: number;
  title: PlayerTitle;
  correctAnswersCount: number;
  totalAnswersCount: number;
}

export interface Team {
  name: string;
  score: number;
  members: string[];
}

export interface GameState {
  currentMode: GameMode | null;
  players: Player[];
  activePlayerIndex: number; // for hotseat or turn-taking
  questions: Question[];
  currentQuestionIndex: number;
  score: number;
  streak: number;
  unlockedTitles: PlayerTitle[];
  answeredQuestions: {
    questionId: string;
    userAnswer: 'A' | 'B' | 'C' | 'D' | null;
    isCorrect: boolean;
  }[];
  // Team Battle Mode properties
  isTeamMode: boolean;
  teams: {
    A: Team;
    B: Team;
  };
  currentTeamTurn: 'A' | 'B';
  isGameOver: boolean;
}
