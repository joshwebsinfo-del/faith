import React, { useState, useEffect, useRef } from 'react';
import { 
  Volume2, 
  VolumeX, 
  Trophy, 
  BookOpen, 
  CheckCircle2, 
  XCircle, 
  Sparkles, 
  Cpu, 
  ArrowRight, 
  ChevronRight, 
  Zap, 
  AlertCircle,
  Timer,
  Award,
  Users,
  RotateCcw
} from 'lucide-react';
import { BIBLE_QUESTIONS } from './data/bibleQuestions';
import { faithAudio } from './components/FaithAudio';
import { Difficulty, PlayerTitle, GameMode, Question } from './types';

export default function App() {
  // Player state loaded from localStorage if available
  const [playerName, setName] = useState<string>(() => {
    return localStorage.getItem('fq_player_name') || 'Believer';
  });
  const [isEditingName, setIsEditingName] = useState(false);

  // Score stats state
  const [score, setScore] = useState<number>(() => {
    return Number(localStorage.getItem('fq_score') || '0');
  });
  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(() => {
    return Number(localStorage.getItem('fq_max_streak') || '0');
  });
  const [selectedMode, setSelectedMode] = useState<GameMode | null>(null);

  // Active question loop variables
  const [currentQuestions, setCurrentQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);
  const [userWasCorrect, setUserWasCorrect] = useState<boolean>(false);

  // Sounds active state
  const [soundsEnabled, setSoundsEnabled] = useState<boolean>(true);

  // AI Game Master Integration State
  const [aiAvailable, setAiAvailable] = useState<boolean>(false);
  const [aiMessage, setAiMessage] = useState<string>('');
  const [useAi, setUseAi] = useState<boolean>(false);
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState<boolean>(false);

  // Timer logic for intense modes (Championship and Scripture Hunt)
  const [timerSeconds, setTimerSeconds] = useState<number>(25);
  const [isTimerActive, setIsTimerActive] = useState<boolean>(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Streak & Title notifications
  const [streakCelebrated, setStreakCelebrated] = useState<boolean>(false);
  const [unlockedTitleCelebrated, setUnlockedTitleCelebrated] = useState<PlayerTitle | null>(null);

  // Team Battle State
  const [teamAName, setTeamAName] = useState<string>('Team Alpha');
  const [teamBName, setTeamBName] = useState<string>('Team Omega');
  const [teamAScore, setTeamAScore] = useState<number>(0);
  const [teamBScore, setTeamBScore] = useState<number>(0);
  const [currentTeamTurn, setCurrentTeamTurn] = useState<'A' | 'B'>('A');

  // Game over review stats
  const [correctAnswersList, setCorrectAnswersList] = useState<boolean[]>([]);

  // Track answered questions in the current session to prevent repetition
  const [sessionAnsweredIds, setSessionAnsweredIds] = useState<string[]>([]);

  // Track points earned in the current quiz session
  const [currentQuizPoints, setCurrentQuizPoints] = useState<number>(0);

  // Tournament Leaderboard states
  const [tournamentScores, setTournamentScores] = useState<any[]>([]);

  // --- Live Arena Sync State ---
  const [isMultiplayerMode, setIsMultiplayerMode] = useState<boolean>(false);
  const [arenaPlayerId] = useState<string>(() => {
    const existing = localStorage.getItem('fq_player_id');
    if (existing) return existing;
    const generated = 'p_' + Math.random().toString(36).substring(2, 11);
    localStorage.setItem('fq_player_id', generated);
    return generated;
  });
  const [arenaTeamName, setArenaTeamName] = useState<string>(() => {
    return localStorage.getItem('fq_team_name') || 'Zion Rangers';
  });
  const [arenaRoomCode, setArenaRoomCode] = useState<string>('FAITH');
  const [arenaRoom, setArenaRoom] = useState<any | null>(null);
  const [isQueryingArena, setIsQueryingArena] = useState<boolean>(false);
  const [arenaError, setArenaError] = useState<string | null>(null);
  const [selectedArenaOption, setSelectedArenaOption] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [isArenaConfirmed, setIsArenaConfirmed] = useState<boolean>(false);
  const [isArenaCorrect, setIsArenaCorrect] = useState<boolean>(false);

  // Synchronous network polling effect for active rooms
  useEffect(() => {
    let intervalId: any = null;
    if (isMultiplayerMode && arenaRoomCode) {
      const cleanCode = arenaRoomCode.trim().toUpperCase();
      intervalId = setInterval(async () => {
        try {
          const res = await fetch(`/api/room/status/${cleanCode}`);
          if (res.ok) {
            const data = await res.json();
            setArenaRoom(data);
          }
        } catch (e) {
          console.error("Poller Error:", e);
        }
      }, 1800);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [isMultiplayerMode, arenaRoomCode]);

  const joinArenaRoom = async (overrideCode?: string) => {
    setIsQueryingArena(true);
    setArenaError(null);
    const targetCode = (overrideCode || arenaRoomCode || '').trim().toUpperCase();
    if (!targetCode) {
      setArenaError('Please enter a valid room code.');
      setIsQueryingArena(false);
      return;
    }

    console.log("[CLIENT] Arena Join Initiated! Room Code: [" + targetCode + "] Name: [" + playerName + "] Team: [" + arenaTeamName + "] PlayerId: [" + arenaPlayerId + "]");

    // Immediately present the connection overlay to avoid lag perception
    setIsMultiplayerMode(true);
    setArenaRoom(null);

    // Keep state fully synchronized so the poller effect always targets the correct room code
    setArenaRoomCode(targetCode);

    try {
      const res = await fetch('/api/room/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: playerName,
          teamName: arenaTeamName,
          roomCode: targetCode,
          playerId: arenaPlayerId
        })
      });
      console.log("[CLIENT] Join Room HTTP response status:", res.status);
      if (!res.ok) {
        throw new Error('Connection rejected. Please double check server status.');
      }
      const data = await res.json();
      console.log("[CLIENT] Join Room JSON received:", data);
      if (data.success) {
        setArenaRoom(data.room);
        localStorage.setItem('fq_team_name', arenaTeamName);
      } else {
        throw new Error(data.error || 'Failed to join group.');
      }
    } catch (err: any) {
      console.error("[CLIENT] Error joining arena room:", err);
      setArenaError(err.message || 'Connecting failed.');
      setIsMultiplayerMode(false);
      setArenaRoom(null);
    } finally {
      setIsQueryingArena(false);
    }
  };

  const createRandomArenaRoom = () => {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += letters[Math.floor(Math.random() * letters.length)];
    }
    setArenaRoomCode(code);
    joinArenaRoom(code);
  };

  const toggleArenaReady = async () => {
    if (!arenaRoom) return;
    const me = arenaRoom.players[arenaPlayerId];
    if (!me) return;
    const nextReady = !me.isReady;
    
    // update locally first to be fully responsive
    const updatedRoom = { ...arenaRoom };
    if (updatedRoom.players[arenaPlayerId]) {
      updatedRoom.players[arenaPlayerId].isReady = nextReady;
    }
    setArenaRoom(updatedRoom);

    try {
      const res = await fetch('/api/room/ready', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: arenaRoomCode,
          playerId: arenaPlayerId,
          isReady: nextReady
        })
      });
      if (res.ok) {
        const data = await res.json();
        setArenaRoom(data.room);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleArenaAnswerConfirm = async () => {
    if (!arenaRoom || isArenaConfirmed || !selectedArenaOption) return;

    const me = arenaRoom.players[arenaPlayerId];
    const currentQ = arenaRoom.questions[me.currentIndex];
    if (!currentQ) return;

    const isCorrect = selectedArenaOption === currentQ.correctOption;
    setIsArenaCorrect(isCorrect);
    setIsArenaConfirmed(true);

    if (isCorrect) {
      faithAudio.playCorrect();
    } else {
      faithAudio.playIncorrect();
    }

    const nextScore = me.score + (isCorrect ? 20 : 0);
    const nextStreak = isCorrect ? me.streak + 1 : 0;
    
    // Streak bonus
    const finalScore = nextScore + (isCorrect && nextStreak > 0 && nextStreak % 3 === 0 ? 15 : 0);

    // Update locally immediately
    const updatedRoom = { ...arenaRoom };
    if (updatedRoom.players[arenaPlayerId]) {
      updatedRoom.players[arenaPlayerId].score = finalScore;
      updatedRoom.players[arenaPlayerId].streak = nextStreak;
    }
    setArenaRoom(updatedRoom);

    // Publish to Server!
    try {
      await fetch('/api/room/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: arenaRoomCode,
          playerId: arenaPlayerId,
          score: finalScore,
          streak: nextStreak,
          currentIndex: me.currentIndex,
          isFinished: false
        })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleArenaNextQuestion = async () => {
    if (!arenaRoom) return;
    setSelectedArenaOption(null);
    setIsArenaConfirmed(false);

    const me = arenaRoom.players?.[arenaPlayerId];
    if (!me) return;
    const isThisLast = me.currentIndex + 1 >= (arenaRoom.questions?.length || 8);
    const nextIndex = me.currentIndex + 1;

    // Update locally
    const updatedRoom = { ...arenaRoom };
    if (updatedRoom.players?.[arenaPlayerId]) {
      updatedRoom.players[arenaPlayerId].currentIndex = nextIndex;
      updatedRoom.players[arenaPlayerId].isFinished = isThisLast;
    }
    setArenaRoom(updatedRoom);

    try {
      await fetch('/api/room/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: arenaRoomCode,
          playerId: arenaPlayerId,
          score: me.score,
          streak: me.streak,
          currentIndex: nextIndex,
          isFinished: isThisLast
        })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const resetArenaRoom = async () => {
    if (!arenaRoom) return;
    try {
      const res = await fetch('/api/room/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode: arenaRoomCode })
      });
      if (res.ok) {
        const data = await res.json();
        setArenaRoom(data.room);
        setSelectedArenaOption(null);
        setIsArenaConfirmed(false);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const leaveArenaRoom = () => {
    setArenaRoom(null);
    setIsMultiplayerMode(false);
  };

  // Fetch AI server status on launch
  useEffect(() => {
    fetch('/api/ai-status')
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        setAiAvailable(data.configured);
        setAiMessage(data.message);
        if (data.configured) {
          setUseAi(true);
        }
      })
      .catch(() => {
        setAiMessage('Running in High-Fidelity Scripture database mode.');
      });
  }, []);


  const totalCorrect = correctAnswersList.filter(Boolean).length;
  const isGameOver = selectedMode && (correctAnswersList.length === currentQuestions.length);

  // Sync state stats with localStorage
  useEffect(() => {
    localStorage.setItem('fq_player_name', playerName);
    localStorage.setItem('fq_score', score.toString());
    localStorage.setItem('fq_max_streak', maxStreak.toString());
  }, [playerName, score, maxStreak]);

  // Load and poll global live tournament standings
  useEffect(() => {
    const fetchStandings = async () => {
      try {
        const res = await fetch('/api/tournament/leaderboard');
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setTournamentScores(data.scores);
          }
        }
      } catch (e) {
        console.error("Tournament standings loading error:", e);
      }
    };

    fetchStandings();
    const intervalId = setInterval(fetchStandings, 5050); // Poll every 5s for live updates
    return () => clearInterval(intervalId);
  }, []);

  // Submit score to the global tournament on game completion
  useEffect(() => {
    if (selectedMode && isGameOver && currentQuestions.length > 0) {
      const modeNamesMap: Record<GameMode, string> = {
        resurrection_quest: 'Resurrection Quest',
        matthew_marathon: 'Matthew Marathon',
        kings_challenge: 'Kings Challenge',
        faith_substance: 'Faith Is The Substance',
        team_battle: 'Team Battle',
        championship: 'Championship Tournament',
        quick_quiz: 'Quick Quiz',
        scripture_hunt: 'Scripture Hunt'
      };

      const quizName = modeNamesMap[selectedMode] || 'Bible Challenge';
      const finalScorePoints = selectedMode === 'team_battle' 
        ? Math.max(teamAScore, teamBScore)
        : currentQuizPoints;

      fetch('/api/tournament/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: arenaPlayerId,
          playerName: playerName,
          teamName: arenaTeamName,
          gameMode: quizName,
          score: finalScorePoints,
          totalQuestions: currentQuestions.length,
          correctCount: totalCorrect
        })
      })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setTournamentScores(data.scores);
          }
        })
        .catch(e => console.error("Leaderboard submit error:", e));
    }
  }, [isGameOver, selectedMode]);

  // Audio mute sync
  useEffect(() => {
    faithAudio.toggle(soundsEnabled);
  }, [soundsEnabled]);

  // Timer tick effect
  useEffect(() => {
    if (isTimerActive && timerSeconds > 0 && !isConfirmed) {
      timerRef.current = setTimeout(() => {
        setTimerSeconds(prev => {
          if (prev <= 4) {
            faithAudio.playTick();
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timerSeconds === 0 && isTimerActive && !isConfirmed) {
      handleConfirmAnswer(true);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isTimerActive, timerSeconds, isConfirmed]);

  // Derive player titles dynamically from scores
  const getPlayerTitle = (pts: number): PlayerTitle => {
    if (pts < 100) return 'Scripture Student';
    if (pts < 300) return 'Disciple';
    if (pts < 600) return 'Bible Warrior';
    if (pts < 1000) return 'Kingdom Champion';
    return 'Faith Legend';
  };

  const currentTitle = getPlayerTitle(score);

  // Trigger sound notifications when title level limits are crossed
  useEffect(() => {
    const lastScore = Number(localStorage.getItem('fq_score') || '0');
    const oldTitle = getPlayerTitle(lastScore);
    const newTitle = getPlayerTitle(score);

    if (oldTitle !== newTitle && score > lastScore) {
      setUnlockedTitleCelebrated(newTitle);
      faithAudio.playLevelUp();
      setTimeout(() => setUnlockedTitleCelebrated(null), 5000);
    }
  }, [score]);

  // Mode Initializer
  const startMode = (mode: GameMode) => {
    setSelectedMode(mode);
    setStreak(0);
    setCorrectAnswersList([]);
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsConfirmed(false);
    setAiExplanation(null);
    setStreakCelebrated(false);

    setTeamAScore(0);
    setTeamBScore(0);
    setCurrentTeamTurn('A');

    // Reset points for the current quiz session
    setCurrentQuizPoints(0);

    // Select offline fallback scriptures first with session-wide duplicate prevention
    let filtered: Question[] = [];
    
    // Gather matching pool for the mode
    let modePool: Question[] = [];
    if (mode === 'resurrection_quest') {
      modePool = BIBLE_QUESTIONS.filter(q => q.category === 'Easter Story');
    } else if (mode === 'matthew_marathon') {
      modePool = BIBLE_QUESTIONS.filter(q => q.category === 'Matthew');
    } else if (mode === 'kings_challenge') {
      modePool = BIBLE_QUESTIONS.filter(q => q.category === '1 Kings' || q.category === '2 Kings');
    } else if (mode === 'faith_substance') {
      modePool = BIBLE_QUESTIONS.filter(q => q.category === 'Faith Is The Substance');
    } else {
      modePool = [...BIBLE_QUESTIONS];
    }

    if (mode === 'championship') {
      // For championship, let's get 2 questions of each difficulty (making exactly 8), trying to avoid session duplicates
      const getDiffQuestions = (diff: Difficulty, count: number) => {
        let options = BIBLE_QUESTIONS.filter(q => q.difficulty === diff);
        let unplayed = options.filter(q => !sessionAnsweredIds.includes(q.id));
        if (unplayed.length < count) {
          unplayed = options; // fallback if we ran out of unplayed
        }
        return unplayed.sort(() => 0.5 - Math.random()).slice(0, count);
      };
      const easy = getDiffQuestions('Easy', 2);
      const med = getDiffQuestions('Medium', 2);
      const hard = getDiffQuestions('Hard', 2);
      const champ = getDiffQuestions('Champion', 2);
      filtered = [...easy, ...med, ...hard, ...champ];
    } else {
      // Try to filter out already played questions during the active session
      let unplayed = modePool.filter(q => !sessionAnsweredIds.includes(q.id));
      if (unplayed.length < 8) {
        // If we don't have enough unplayed questions left in this category, clear session history for this category
        setSessionAnsweredIds(prev => prev.filter(id => !modePool.some(mq => mq.id === id)));
        unplayed = modePool;
      }
      filtered = unplayed.sort(() => 0.5 - Math.random()).slice(0, 8);
    }

    // Add these selected questions to session answered list
    const selectedIds = filtered.map(q => q.id);
    setSessionAnsweredIds(prev => {
      const merged = [...prev, ...selectedIds];
      return merged.filter((item, index) => merged.indexOf(item) === index);
    });

    setCurrentQuestions(filtered);

    // If AI is configured and enabled, do a single batched fetch for the entire quiz to erase any load times
    if (useAi && aiAvailable) {
      setIsAiLoading(true);
      setAiError(null);

      const themeCategoryStr = mode === 'resurrection_quest' ? 'Easter Story'
                             : mode === 'matthew_marathon' ? 'Matthew'
                             : mode === 'kings_challenge' ? '1 Kings & 2 Kings, Elijah & Elisha'
                             : mode === 'faith_substance' ? 'Faith Is The Substance'
                             : 'Bible scriptures mix';

      const themeDifficultyStr = mode === 'championship' ? 'Champion'
                               : mode === 'kings_challenge' ? 'Hard'
                               : 'Medium';

      fetch('/api/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: themeCategoryStr,
          difficulty: themeDifficultyStr,
          count: filtered.length
        })
      })
        .then(res => {
          if (!res.ok) throw new Error("Quiz Batch failed.");
          return res.json();
        })
        .then(data => {
          if (data.success && data.questions && data.questions.length > 0) {
            setCurrentQuestions(data.questions);
          }
        })
        .catch(err => {
          console.warn("AI Loader failed. Pre-loaded offline local scriptures active.", err);
          setAiError("Scripture server busy. Offline scriptures active.");
        })
        .finally(() => {
          setIsAiLoading(false);
        });
    }

    // Start timer for timed modes
    if (mode === 'scripture_hunt' || mode === 'championship') {
      setTimerSeconds(25);
      setIsTimerActive(true);
    } else {
      setIsTimerActive(false);
    }
  };

  // Confirm and score the answer selection
  const handleConfirmAnswer = async (timeoutOccurred = false) => {
    if (isConfirmed) return;

    const currentQ = currentQuestions[currentIndex];
    if (!currentQ) return;

    setIsTimerActive(false);

    let isCorrect = false;
    if (!timeoutOccurred && selectedOption === currentQ.correctOption) {
      isCorrect = true;
    }

    setUserWasCorrect(isCorrect);
    setIsConfirmed(true);

    const questionPointsMap: Record<Difficulty, number> = {
      Easy: 10,
      Medium: 20,
      Hard: 30,
      Champion: 50
    };

    const ptsEarned = questionPointsMap[currentQ.difficulty] || 10;

    if (isCorrect) {
      faithAudio.playCorrect();
      
      if (selectedMode === 'team_battle') {
        if (currentTeamTurn === 'A') {
          setTeamAScore(prev => prev + ptsEarned);
        } else {
          setTeamBScore(prev => prev + ptsEarned);
        }
      } else {
        setScore(prev => prev + ptsEarned);
        setCurrentQuizPoints(prev => prev + ptsEarned);
      }

      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > maxStreak) {
        setMaxStreak(nextStreak);
      }

      if (nextStreak > 0 && nextStreak % 3 === 0) {
        setStreakCelebrated(true);
        faithAudio.playStreak();
        if (selectedMode !== 'team_battle') {
          setScore(prev => prev + 15);
          setCurrentQuizPoints(prev => prev + 15);
        }
      } else {
        setStreakCelebrated(false);
      }
    } else {
      faithAudio.playIncorrect();
      setStreak(0);
      setStreakCelebrated(false);
    }

    setCorrectAnswersList(prev => [...prev, isCorrect]);

    if (useAi && aiAvailable) {
      setIsExplaining(true);
      try {
        const response = await fetch('/api/explain-wisdom', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionText: currentQ.questionText,
            reference: currentQ.reference,
            correctAnswer: `${currentQ.correctOption}: ${currentQ.options[currentQ.correctOption]}`,
            selectedAnswer: timeoutOccurred ? 'Timeout' : selectedOption ? `${selectedOption}: ${currentQ.options[selectedOption]}` : 'None'
          })
        });
        if (response.ok) {
          const resJson = await response.json();
          setAiExplanation(resJson.explanation);
        }
      } catch (err) {
        console.warn(err);
      } finally {
        setIsExplaining(false);
      }
    }
  };

  const handleSkipQuestion = () => {
    setStreak(0);
    setCorrectAnswersList(prev => [...prev, false]);
    handleNextQuestion();
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    setIsConfirmed(false);
    setAiExplanation(null);
    setStreakCelebrated(false);

    if (selectedMode === 'team_battle') {
      setCurrentTeamTurn(currentTeamTurn === 'A' ? 'B' : 'A');
    }

    if (currentIndex + 1 < currentQuestions.length) {
      setCurrentIndex(prev => prev + 1);
      if (selectedMode === 'scripture_hunt' || selectedMode === 'championship') {
        setTimerSeconds(25);
        setIsTimerActive(true);
      }
    } else {
      setIsTimerActive(false);
    }
  };

  const resetGameAndStats = () => {
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setSelectedMode(null);
    localStorage.setItem('fq_score', '0');
    localStorage.setItem('fq_max_streak', '0');
  };

  const getTitleProgress = (pts: number) => {
    if (pts < 100) return { min: 0, max: 100, current: pts, percent: (pts / 100) * 100, next: 'Disciple' };
    if (pts < 300) return { min: 100, max: 300, current: pts - 100, percent: ((pts - 100) / 200) * 100, next: 'Bible Warrior' };
    if (pts < 600) return { min: 300, max: 600, current: pts - 300, percent: ((pts - 300) / 300) * 100, next: 'Kingdom Champion' };
    if (pts < 1000) return { min: 600, max: 1000, current: pts - 600, percent: ((pts - 600) / 400) * 100, next: 'Faith Legend' };
    return { min: 1000, max: 1000, current: 0, percent: 100, next: 'Max Rank' };
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative select-none">
      {/* Dynamic gradients for nice look */}
      <div 
        className="absolute inset-0 pointer-events-none" 
        style={{ 
          background: 'radial-gradient(circle at 50% -10%, #201048 0%, #030712 85%)' 
        }} 
      />

      {/* HEADER SECTION - Compact on Mobile */}
      <header className="border-b border-slate-900 bg-slate-950/90 backdrop-blur-md sticky top-0 z-50 px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => setSelectedMode(null)}>
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow-lg">
              <BookOpen className="h-5 w-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-lg font-serif font-black tracking-tight text-amber-400 leading-none">FAITH QUIZ</h1>
              <p className="text-[8px] uppercase tracking-widest text-slate-400">Word of God Challenge</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {/* Audio State Switch */}
            <button 
              onClick={() => setSoundsEnabled(!soundsEnabled)} 
              className={`p-1.5 rounded-full border transition-all cursor-pointer ${
                soundsEnabled 
                  ? 'bg-amber-400/10 border-amber-400/30 text-amber-400 hover:bg-amber-400/20' 
                  : 'bg-slate-900 border-slate-800 text-slate-500 hover:bg-slate-800'
              }`}
            >
              {soundsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            {/* Score pill */}
            <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-full px-3 py-1 font-mono text-xs text-amber-400">
              <Trophy className="h-3.5 w-3.5" />
              <span>{score} <span className="text-[8px] text-slate-400 uppercase">pts</span></span>
            </div>
          </div>
        </div>
      </header>

      {/* NOTIFICATIONS COMPONENT */}
      <div className="max-w-xl mx-auto w-full px-4 mt-2">
        {streakCelebrated && (
          <div className="bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-transparent border-l-4 border-amber-500 p-3 rounded-r-lg shadow-lg flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2">
              <span className="text-xl">🔥</span>
              <div>
                <h4 className="text-xs font-bold text-amber-400">🔥 STREAK BONUS!</h4>
                <p className="text-[10px] text-slate-300">Three in a row! Earned +15 points.</p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-amber-400">STREAK: {streak}</span>
          </div>
        )}

        {unlockedTitleCelebrated && (
          <div className="bg-gradient-to-r from-teal-500/20 via-sky-600/10 to-transparent border-l-4 border-teal-400 p-3 rounded-r-lg shadow-lg flex items-center space-x-2.5 mb-2 animate-pulse">
            <span className="text-xl">🏆</span>
            <div>
              <span className="text-[8px] font-mono font-bold text-teal-400 uppercase block">Title unlocked!</span>
              <h4 className="text-xs font-serif font-black text-slate-100">{unlockedTitleCelebrated}</h4>
            </div>
          </div>
        )}
      </div>

      {/* APP WORKSPACE MAIN CONTAINER */}
      <main className={`flex-1 w-full mx-auto px-4 py-4 flex flex-col justify-center transition-all duration-300 ${(!selectedMode && !isMultiplayerMode) ? 'max-w-5xl' : 'max-w-xl'}`}>

        {/* --- SCREEN 1: COMPACT MINI PORTAL --- */}
        {!selectedMode && !isMultiplayerMode && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
            
            {/* Left Column: Choose Theme & Join Arena */}
            <div className="lg:col-span-7 bg-slate-950/70 border border-slate-900 p-6 rounded-2xl shadow-xl text-center relative overflow-hidden">
              {/* Branding Display for mobile-first */}
              <div className="mb-4">
                <div className="text-4xl mb-1 animate-pulse">📖</div>
                <h2 className="text-2xl sm:text-3xl font-serif font-black tracking-tight text-white mb-1">FAITH QUIZ</h2>
                <p className="text-emerald-400 text-xs italic font-serif">"Faith is the substance of things hoped for"</p>
                <div className="h-px w-32 bg-gradient-to-r from-transparent via-amber-500/40 to-transparent mx-auto mt-2.5" />
              </div>

              {/* Simple Player Name / Stats Row */}
              <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-900 text-left mb-5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest block">PLAYER</span>
                    {isEditingName ? (
                      <div className="flex items-center mt-1">
                        <input 
                          type="text" 
                          value={playerName}
                          onChange={(e) => setName(e.target.value)}
                          onBlur={() => setIsEditingName(false)}
                          onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
                          className="bg-slate-950 border border-amber-500 rounded-md px-2 py-0.5 text-xs font-bold text-amber-400 focus:outline-none w-28"
                          maxLength={14}
                          autoFocus
                        />
                      </div>
                    ) : (
                      <div className="flex items-center">
                        <span className="font-bold text-slate-200 text-xs">{playerName}</span>
                        <button onClick={() => setIsEditingName(true)} className="ml-2 text-[10px] text-amber-400 underline cursor-pointer hover:text-amber-300">(edit)</button>
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest block">TITLE</span>
                    <span className="text-[10px] text-amber-300 font-bold block">{currentTitle}</span>
                  </div>
                </div>

                {/* Stats row & level progress score bar */}
                <div className="mt-3 pt-2.5 border-t border-slate-950/65 font-mono">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Streak: {maxStreak}</span>
                    <span>Points: {score} pt</span>
                  </div>
                  
                  {/* Graphical Score Bar */}
                  <div className="mt-3">
                    <div className="flex justify-between items-center text-[8px] text-slate-500 uppercase tracking-widest mb-1">
                      <span>Rank Progress</span>
                      <span>{Math.round(getTitleProgress(score).percent)}% to {getTitleProgress(score).next}</span>
                    </div>
                    <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden p-[1px] border border-slate-800 shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)]">
                      <div 
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-amber-300 shadow-[0_0_8px_#f59e0b] transition-all duration-1000"
                        style={{ width: `${getTitleProgress(score).percent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Scripture toggle in lobby */}
              {aiAvailable && (
                <div className="bg-gradient-to-r from-amber-500/5 to-purple-500/5 border border-purple-900/30 rounded-xl p-3 flex items-center justify-between text-left mb-5 text-xs">
                  <div>
                    <h5 className="font-bold text-slate-300 flex items-center">
                      AI Scripture Guide
                      <span className="ml-1.5 bg-purple-500/10 text-[8px] text-purple-400 px-1 rounded uppercase tracking-wider font-mono font-bold">Dynamic</span>
                    </h5>
                    <p className="text-[10px] text-slate-400">Generate extra dynamic bible questions</p>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={useAi} 
                    onChange={() => setUseAi(!useAi)} 
                    className="rounded border-slate-705 text-purple-600 focus:ring-purple-500 h-4.5 w-4.5 cursor-pointer"
                  />
                </div>
              )}

              {/* Simple Mode Buttons */}
              <div className="text-left space-y-2.5">
                <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest text-center block mb-2">CHOOSE THEME</span>
                
                <button 
                  onClick={() => startMode('resurrection_quest')}
                  className="w-full flex items-center justify-between p-3 border border-slate-900 bg-slate-950/60 hover:border-amber-500/40 rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-xs font-bold text-amber-300">1. Resurrection Quest</h4>
                    <p className="text-[10px] text-slate-400">Easter Story, Crucifixion, & Empty Tomb</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-600" />
                </button>

                <button 
                  onClick={() => startMode('matthew_marathon')}
                  className="w-full flex items-center justify-between p-3 border border-slate-900 bg-slate-950/60 hover:border-amber-500/40 rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-xs font-bold text-amber-300">2. Matthew Marathon</h4>
                    <p className="text-[10px] text-slate-400">Sermon on the Mount & Parables</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-600" />
                </button>

                <button 
                  onClick={() => startMode('kings_challenge')}
                  className="w-full flex items-center justify-between p-3 border border-slate-900 bg-slate-950/60 hover:border-amber-500/40 rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-xs font-bold text-amber-300">3. Kings Challenge</h4>
                    <p className="text-[10px] text-slate-400">1 Kings & 2 Kings, Elijah & Elisha</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-600" />
                </button>

                <button 
                  onClick={() => startMode('faith_substance')}
                  className="w-full flex items-center justify-between p-3 border border-slate-900 bg-slate-950/60 hover:border-amber-500/40 rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-xs font-bold text-amber-300">4. Faith Is The Substance</h4>
                    <p className="text-[10px] text-slate-400">Hebrews 11 Hall of Faith Patriarchs</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-600" />
                </button>

                <button 
                  onClick={() => startMode('team_battle')}
                  className="w-full flex items-center justify-between p-3 border border-teal-500/20 bg-teal-500/5 hover:bg-teal-500/10 rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-xs font-bold text-teal-400">5. Team Battle (Local Multiplayer)</h4>
                    <p className="text-[10px] text-slate-300">Alpha vs Omega team-based play</p>
                  </div>
                  <Users className="h-4 w-4 text-teal-500" />
                </button>

                <button 
                  onClick={() => startMode('championship')}
                  className="w-full flex items-center justify-between p-3 border border-purple-500/20 bg-purple-500/5 hover:bg-purple-500/10 rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-xs font-bold text-purple-400">6. Championship Tournament</h4>
                    <p className="text-[10px] text-slate-300">Time-sensitive high points gauntlet (25s)</p>
                  </div>
                  <Award className="h-4 w-4 text-purple-400" />
                </button>
              </div>

              <div className="flex gap-2.5 mt-5">
                <button 
                  onClick={() => startMode('quick_quiz')}
                  className="flex-1 py-2 border border-slate-800 hover:bg-slate-950 text-[10px] font-bold rounded-xl uppercase tracking-wider cursor-pointer"
                >
                  Quick Quiz (5 Qs)
                </button>
                <button 
                  onClick={() => startMode('scripture_hunt')}
                  className="flex-1 py-2 border border-slate-800 hover:bg-slate-950 text-[10px] font-bold rounded-xl uppercase tracking-wider cursor-pointer"
                >
                  Scripture Hunt
                </button>
              </div>

              {/* Live Fellowship Arena Registration form */}
              <div className="bg-gradient-to-br from-indigo-950/40 to-slate-900/60 border border-indigo-900/40 p-4 rounded-xl text-left mt-5 text-xs relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
                
                <div className="flex items-center space-x-2 mb-2.5">
                  <span className="text-base">⚡</span>
                  <div>
                    <h3 className="text-xs font-serif font-black text-indigo-300 uppercase tracking-widest leading-tight">Live Fellowship Arena</h3>
                    <p className="text-[9px] text-slate-400">Join synchronized competitions with real-time score grid</p>
                  </div>
                </div>

                <div className="space-y-2.5 mt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[8px] font-mono text-slate-500 uppercase tracking-widest block mb-1">Your Team Name</label>
                      <input 
                        type="text"
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-300 focus:outline-none focus:border-indigo-500"
                        value={arenaTeamName}
                        onChange={(e) => setArenaTeamName(e.target.value)}
                        placeholder="e.g. Zion Rangers"
                        maxLength={18}
                      />
                    </div>
                    <div>
                      <label className="text-[8px] font-mono text-slate-500 uppercase tracking-widest block mb-1">Room Code</label>
                      <input 
                        type="text"
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-indigo-455 font-mono tracking-widest font-black focus:outline-none focus:border-indigo-500 uppercase"
                        value={arenaRoomCode}
                        onChange={(e) => setArenaRoomCode(e.target.value.toUpperCase())}
                        placeholder="FAITH"
                        maxLength={6}
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1 border-t border-slate-900">
                    <button 
                      onClick={createRandomArenaRoom}
                      disabled={isQueryingArena}
                      className="flex-1 py-1.5 border border-indigo-900/40 hover:bg-indigo-950/20 active:scale-95 text-[9px] font-bold text-indigo-400 uppercase tracking-wider rounded-lg transition-all cursor-pointer"
                    >
                      🎲 Random Room
                    </button>
                    <button 
                      onClick={() => joinArenaRoom()}
                      disabled={isQueryingArena}
                      className="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase text-[9px] rounded-lg shadow-md hover:scale-95 transition-all text-center cursor-pointer"
                    >
                      {isQueryingArena ? 'Joining...' : '⚡ Enter Lobby'}
                    </button>
                  </div>

                  {arenaError && (
                    <p className="text-[9px] text-rose-450 font-mono text-center pt-0.5">⚠️ {arenaError}</p>
                  )}
                </div>
              </div>

              {/* Clean, tiny welcome message wrapper */}
              <div className="border-t border-slate-900 pt-4 mt-4 font-mono text-[10px] text-amber-500/70">
                📖 FAITH QUIZ • Test Your Faith • Know The Word • Claim The Crown
              </div>
            </div>

            {/* Right Column: Live Fellowship Tournament & Standings Board */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              
              {/* Leaderboard Table Card */}
              <div className="bg-slate-950/80 border border-slate-900 rounded-2xl p-4 shadow-xl text-left">
                <div className="flex items-center justify-between border-b border-slate-900 pb-2.5 mb-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-rose-500 animate-pulse text-base">🔴</span>
                    <div>
                      <h4 className="text-xs font-serif font-black tracking-wider text-slate-200 uppercase">Live Tournament Board</h4>
                      <p className="text-[9px] text-slate-500">Real-time fellowship scoreboard</p>
                    </div>
                  </div>
                  <Trophy className="h-4 w-4 text-amber-400" />
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-900 bg-slate-900/10">
                  {/* Table Header */}
                  <div className="grid grid-cols-12 gap-1 bg-slate-900/40 p-2 text-[9px] font-mono text-slate-500 uppercase font-black">
                    <div className="col-span-2 text-center">Rank</div>
                    <div className="col-span-4">Player</div>
                    <div className="col-span-3">Attended</div>
                    <div className="col-span-3 text-right">Score</div>
                  </div>

                  {/* Scrollable standings list */}
                  <div className="max-h-[220px] overflow-y-auto divide-y divide-slate-900/30 font-mono text-[10px]">
                    {tournamentScores.length === 0 ? (
                      <p className="text-center text-slate-600 py-6 italic">No completions recorded yet.</p>
                    ) : (
                      tournamentScores.map((scoreRecord: any, index: number) => {
                        const isMe = scoreRecord.playerId === arenaPlayerId;
                        return (
                          <div 
                            key={scoreRecord.id} 
                            className={`grid grid-cols-12 gap-1 px-2 py-2 items-center ${isMe ? 'bg-indigo-500/10 border-y border-indigo-500/10' : 'hover:bg-slate-900/30'}`}
                          >
                            {/* Rank Column */}
                            <div className={`col-span-2 text-center font-bold text-[9px] ${index === 0 ? 'text-amber-400' : index === 1 ? 'text-slate-300' : index === 2 ? 'text-amber-600' : 'text-slate-500'}`}>
                              {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                            </div>
                            
                            {/* Player info column */}
                            <div className="col-span-4 pr-1 text-left truncate">
                              <span className={`font-bold block truncate ${isMe ? 'text-indigo-400' : 'text-slate-200'}`}>
                                {scoreRecord.playerName}
                              </span>
                              <span className="text-[8px] text-slate-500 block truncate leading-none font-sans">
                                {scoreRecord.teamName}
                              </span>
                            </div>

                            {/* Attended Quiz info */}
                            <div className="col-span-3 truncate text-slate-400 text-[9px] font-sans text-left">
                              {scoreRecord.gameMode}
                            </div>

                            {/* Score total */}
                            <div className="col-span-3 text-right">
                              <span className="font-bold text-amber-400">
                                {scoreRecord.score} pt
                              </span>
                              <span className="text-[8px] text-slate-500 block leading-none font-sans">
                                {scoreRecord.correctCount}/{scoreRecord.totalQuestions} ok
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Dynamic live match activity feed overlay */}
              <div className="bg-slate-950/80 border border-slate-900 rounded-2xl p-4 shadow-xl text-left">
                <div className="flex items-center space-x-1.5 border-b border-slate-900 pb-2.5 mb-3">
                  <span className="h-2 w-2 bg-emerald-500 rounded-full animate-pulse" />
                  <h4 className="text-xs font-serif font-black tracking-wider text-slate-200 uppercase">Recent Competitions Log</h4>
                </div>

                <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                  {tournamentScores.slice(0, 8).map((scoreRecord: any) => (
                    <div key={'log_' + scoreRecord.id} className="flex justify-between items-start text-[9px] font-mono hover:bg-slate-905/30 p-2 rounded transition-colors border border-slate-900/30 bg-slate-950/30">
                      <div className="text-left truncate flex-1 pr-1">
                        <span className="font-bold text-slate-300">{scoreRecord.playerName}</span> 
                        <span className="text-slate-500"> on </span> 
                        <strong className="text-indigo-400 font-sans font-bold">{scoreRecord.gameMode}</strong>
                        <div className="text-slate-500 text-[8px] font-sans mt-0.5">
                          Team: <span className="text-amber-500 font-serif font-black">[{scoreRecord.teamName}]</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-emerald-400 font-bold">+{scoreRecord.score} pts</div>
                        <div className="text-[8px] text-slate-600">{new Date(scoreRecord.attendedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* --- SCREEN 1.5: LIVE ARENA SYNCHRONIZED MULTIPLAYER --- */}
        {isMultiplayerMode && !arenaRoom && (
          <div className="w-full max-w-xl text-center bg-slate-950/70 border border-slate-900 p-8 rounded-2xl shadow-xl space-y-4">
            <div className="h-10 w-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <h3 className="text-sm font-serif font-black text-indigo-400 uppercase tracking-widest">⚔️ Connecting to Arena</h3>
            <p className="text-[10px] text-slate-400 font-mono">Gathering believers, styling synchronized grids...</p>
            <button 
              onClick={() => {
                setIsMultiplayerMode(false);
                setArenaRoom(null);
                setArenaError(null);
              }}
              className="mt-2 px-3 py-1.5 border border-slate-800 text-[9px] uppercase font-mono text-slate-500 hover:text-slate-350 rounded-lg hover:bg-slate-900 transition-colors cursor-pointer"
            >
              🚪 Cancel Connection
            </button>
          </div>
        )}

        {isMultiplayerMode && arenaRoom && (
          <div className="w-full max-w-xl text-left bg-slate-950/70 border border-slate-900 p-5 rounded-2xl shadow-xl">
            
            {/* LOBBY VIEW STATE */}
            {arenaRoom.status === 'lobby' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-900 pb-3">
                  <div>
                    <h3 className="text-base font-serif font-black text-indigo-400">⚔️ LIVE FELLOWSHIP LOBBY</h3>
                    <p className="text-[10px] text-slate-400">Waiting for all players to declare readiness...</p>
                  </div>
                  <div className="bg-indigo-950 border border-indigo-500/30 px-3 py-1.5 rounded-lg text-center font-mono">
                    <span className="text-[8px] text-indigo-300 uppercase font-bold block leading-none">Code</span>
                    <span className="text-xs font-black text-amber-400 tracking-wider leading-none">{arenaRoom.code}</span>
                  </div>
                </div>

                {/* Team Name notice */}
                <div className="p-2.5 bg-indigo-500/10 border border-indigo-505/10 rounded-lg text-[10px] text-slate-300">
                  🛡️ You joined as team <strong className="text-amber-400">{arenaRoom.players?.[arenaPlayerId]?.teamName || arenaTeamName}</strong>. Ready up to start!
                </div>

                {/* Real-time players grid list */}
                <div>
                  <h4 className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest mb-2.5">Believers in Lobby</h4>
                  <div className="space-y-2">
                    {Object.values(arenaRoom.players || {}).map((p: any) => {
                      const isMe = p.id === arenaPlayerId;
                      return (
                        <div key={p.id} className="flex items-center justify-between bg-slate-900/50 p-2.5 rounded-xl border border-slate-900/50">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs">⛪</span>
                            <div>
                              <span className={`text-xs font-bold ${isMe ? 'text-indigo-400 font-black' : 'text-slate-200'}`}>
                                {p.name} {isMe && '(You)'}
                              </span>
                              <span className="text-[9px] text-slate-500 ml-1.5 font-mono">[{p.teamName || 'Orthodox Seeker'}]</span>
                            </div>
                          </div>
                          <div>
                            {p.isReady ? (
                              <span className="bg-emerald-500/10 text-emerald-400 text-[9px] font-bold px-2 py-0.5 rounded border border-emerald-500/20 font-mono">✅ READY</span>
                            ) : (
                              <span className="bg-slate-950 text-slate-500 text-[9px] font-bold px-2 py-0.5 rounded border border-slate-900 font-mono">⏳ WAITING</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Big Ready status action key */}
                <div className="pt-4 flex gap-2">
                  <button 
                    onClick={leaveArenaRoom}
                    className="px-4 py-3 border border-slate-800 hover:bg-slate-900 text-[10px] font-bold uppercase tracking-wider text-slate-400 rounded-xl cursor-pointer"
                  >
                    🚪 Leave
                  </button>
                  <button 
                    onClick={toggleArenaReady}
                    className={`flex-1 py-3 text-[11px] font-bold uppercase tracking-widest rounded-xl shadow-lg transition-all active:scale-95 cursor-pointer ${
                      arenaRoom.players?.[arenaPlayerId]?.isReady 
                        ? 'bg-amber-500 text-slate-950 font-black hover:bg-amber-450' 
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    }`}
                  >
                    {arenaRoom.players?.[arenaPlayerId]?.isReady ? '⏳ WAITING FOR OTHERS (CLICK TO UNREADY)' : '🔥 DECLARE MY TEAM READY'}
                  </button>
                </div>
              </div>
            )}

            {/* PLAYING STATE VIEW */}
            {arenaRoom.status === 'playing' && (() => {
              const me = arenaRoom.players?.[arenaPlayerId];
              if (!me) return <p className="text-xs font-mono text-rose-450">Synchronizing connection...</p>;

              const qIndex = me.currentIndex || 0;
              const currentQ = arenaRoom.questions?.[qIndex];
              const isFinished = me.isFinished;

              if (isFinished) {
                return (
                  <div className="text-center py-6 space-y-4">
                    <span className="text-4xl animate-bounce block">✨</span>
                    <h3 className="text-sm font-serif font-black text-indigo-400 uppercase tracking-wider">Lobby Progress Finished!</h3>
                    <p className="text-[11px] text-slate-400 max-w-xs mx-auto leading-relaxed">
                      You've answered all {arenaRoom.questions?.length || 8} scriptures. Please wait while other teams and bot competitors complete their questions!
                    </p>
                    
                    {/* Synchronized Score view dynamically updated */}
                    <div className="bg-slate-900/60 border border-slate-900 p-4 rounded-xl text-left">
                      <h4 className="text-[9px] font-mono text-slate-500 uppercase tracking-widest mb-2.5">Lobby Standings</h4>
                      <div className="space-y-2">
                        {Object.values(arenaRoom.players || {}).sort((a: any, b: any) => (b.score || 0) - (a.score || 0)).map((p: any) => (
                          <div key={p.id} className="flex justify-between items-center text-xs">
                            <span className="font-serif text-slate-300 font-bold">{p.name || 'Anonymous'} ({p.teamName || 'Believer'})</span>
                            <span className="font-mono font-bold text-amber-400">{p.score || 0} pts</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              }

              if (!currentQ) {
                return <p className="text-xs font-mono text-slate-400">Loading synchronized scriptures...</p>;
              }

              return (
                <div>
                  {/* Status header */}
                  <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 mb-2.5">
                    <span className="text-indigo-400 font-bold uppercase">FELLOWSHIP ARENA</span>
                    <span>QUESTION {qIndex + 1} OF {arenaRoom.questions?.length || 8}</span>
                  </div>

                  {/* Question visual progress bar */}
                  <div className="h-1 w-full bg-slate-900 rounded-full mb-4 overflow-hidden">
                    <div 
                      className="h-full bg-indigo-500 transition-all duration-300"
                      style={{ width: `${((qIndex + 1) / (arenaRoom.questions?.length || 8)) * 100}%` }}
                    />
                  </div>

                  {/* Synchronized Question Box */}
                  <div className="bg-slate-950 border border-slate-900 p-4 rounded-xl space-y-4 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-serif font-bold text-amber-500 italic block">{currentQ.category || 'Scripture Study'}</span>
                      <span className="text-[8px] uppercase tracking-widest font-bold font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400">{currentQ.difficulty || 'Normal'}</span>
                    </div>

                    <h3 className="text-sm font-serif font-bold text-slate-200 leading-snug">{currentQ.questionText}</h3>

                    {/* Touch lists */}
                    <div className="space-y-2">
                      {Object.entries(currentQ.options || {}).map(([key, value]: [string, any]) => {
                        const isSelected = selectedArenaOption === key;
                        const isCorrectOption = key === currentQ.correctOption;
                        
                        let cardStyle = "border-slate-800 bg-slate-900/50 hover:bg-slate-900 text-slate-200";
                        let keyStyle = "border-slate-700 text-slate-400";

                        if (isArenaConfirmed) {
                          if (isCorrectOption) {
                            cardStyle = "border-emerald-500 bg-emerald-500/10 text-emerald-200";
                            keyStyle = "bg-emerald-500 border-emerald-500 text-slate-950 font-black";
                          } else if (isSelected) {
                            cardStyle = "border-rose-500 bg-rose-500/10 text-rose-200";
                            keyStyle = "bg-rose-500 border-rose-500 text-white font-black";
                          } else {
                            cardStyle = "border-slate-950 bg-slate-950/20 text-slate-600 opacity-60";
                            keyStyle = "border-slate-900 text-slate-600";
                          }
                        } else if (isSelected) {
                          cardStyle = "border-indigo-400 bg-indigo-400/10 text-indigo-300 shadow-[0_0_15px_rgba(129,140,248,0.1)]";
                          keyStyle = "bg-indigo-400 border-indigo-400 text-slate-950 font-black";
                        }

                        return (
                          <button
                            key={key}
                            onClick={() => !isArenaConfirmed && setSelectedArenaOption(key as any)}
                            disabled={isArenaConfirmed}
                            className={`w-full group p-3.5 rounded-xl flex items-center space-x-3 text-left cursor-pointer transition-all duration-150 ${cardStyle}`}
                          >
                            <span className={`w-7 h-7 flex-shrink-0 flex items-center justify-center border-2 rounded-full font-black text-xs ${keyStyle}`}>
                              {key}
                            </span>
                            <span className="text-xs sm:text-sm font-medium">{value}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Result screen */}
                    {isArenaConfirmed ? (
                      <div className="border-t border-slate-900 pt-3 mt-4 space-y-2">
                        <div className="flex items-start space-x-2">
                          <span className={`text-base ${isArenaCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>{isArenaCorrect ? 'Amen!' : 'Notice:'}</span>
                          <div>
                            <h4 className={`text-xs font-bold ${isArenaCorrect ? 'text-emerald-400' : 'text-rose-450'}`}>
                              {isArenaCorrect ? 'Your answer is correct! +20 XP' : `Correct answer was ${currentQ.correctOption}`}
                            </h4>
                            <p className="text-[9px] font-mono text-amber-500 mt-0.5">{currentQ.reference}</p>
                            <p className="text-xs text-slate-350 pr-2 italic mt-1.5 pl-2 border-l border-amber-500/30 leading-snug">"{currentQ.explanation}"</p>
                          </div>
                        </div>

                        <div className="flex justify-end pt-2">
                          <button
                            onClick={handleArenaNextQuestion}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase tracking-wider text-[10px] rounded-lg shadow-md flex items-center space-x-1 hover:scale-95 transition-all cursor-pointer"
                          >
                            <span>{qIndex + 1 === (arenaRoom.questions?.length || 8) ? 'Done & Review standings' : 'Next Question'}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-end pt-1 border-t border-slate-900">
                        <button
                          onClick={handleArenaAnswerConfirm}
                          disabled={!selectedArenaOption}
                          className={`mt-2 px-4 py-2 font-bold uppercase tracking-widest text-[9px] rounded-lg shadow-md transition-all ${
                            selectedArenaOption 
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer' 
                              : 'bg-slate-900 text-slate-600 border border-slate-950 cursor-not-allowed'
                          }`}
                        >
                          Confirm Team Answer
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Real Score Grid list underneath */}
                  <div className="bg-indigo-950/20 border border-indigo-900/30 rounded-xl p-3">
                    <h4 className="text-[10px] font-mono font-bold text-indigo-400 uppercase tracking-widest mb-2 flex items-center justify-between">
                      <span>🏆 Live Fellowship Score Grid</span>
                      <span className="animate-pulse bg-emerald-500/10 text-emerald-400 text-[8px] px-1.5 py-0.5 rounded font-mono font-bold">Live Sync Active</span>
                    </h4>
                    <div className="space-y-1.5">
                      {Object.values(arenaRoom.players || {})
                        .sort((a: any, b: any) => (b.score || 0) - (a.score || 0))
                        .map((p: any, idx: number) => {
                          const isPlayerMe = p.id === arenaPlayerId;
                          return (
                            <div key={p.id} className={`flex items-center justify-between p-2 rounded-lg text-xs transition-colors ${isPlayerMe ? 'bg-indigo-500/10 border border-indigo-500/30' : 'bg-slate-900/30'}`}>
                              <div className="flex items-center space-x-2 truncate">
                                <span className="font-mono text-[10px] text-slate-500">#{idx + 1}</span>
                                <span className={`font-serif font-bold ${isPlayerMe ? 'text-indigo-300' : 'text-slate-350'}`}>{p.name} {isPlayerMe && '(You)'}</span>
                                <span className="text-[9px] text-slate-500 truncate mt-0.5">({p.teamName || 'Believer'})</span>
                              </div>
                              <div className="flex items-center space-x-2.5">
                                {p.streak >= 3 && <span className="text-[8px] bg-amber-500/15 text-amber-500 font-bold px-1 rounded">🔥 {p.streak}</span>}
                                <span className="text-[9px] text-slate-400 font-mono font-bold">Q{(p.currentIndex || 0) + 1}/{arenaRoom.questions?.length || 8}</span>
                                <span className="font-mono font-bold text-amber-400">{p.score || 0} XP</span>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  <div className="pt-4 text-center">
                    <button 
                      onClick={leaveArenaRoom}
                      className="px-3 py-1.5 border border-rose-955/35 bg-rose-950/5 hover:bg-rose-950/15 text-rose-350 hover:text-rose-205 text-[10px] font-mono uppercase rounded-lg transition-colors cursor-pointer"
                    >
                      🚪 Quit Synchronized Game
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* ENDED STATE VIEW */}
            {arenaRoom.status === 'ended' && (() => {
              const sorted = (Object.values(arenaRoom.players || {}) as any[]).sort((a: any, b: any) => (b.score || 0) - (a.score || 0));
              const winner = sorted[0] as any;

              return (
                <div className="text-center space-y-5">
                  <span className="text-4xl">👑</span>
                  <span className="text-[8px] font-mono font-bold uppercase tracking-widest text-indigo-400 block">FELLOWSHIP SUMMARY COMPLETE</span>
                  <h3 className="text-xl font-serif font-black text-slate-100 mt-1">Standings Restored!</h3>
                  <div className="h-px w-24 bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent mx-auto" />

                  {/* Winner Display card */}
                  {winner && (
                    <div className="bg-amber-500/10 border border-amber-550/20 p-4 rounded-xl max-w-sm mx-auto space-y-1">
                      <span className="text-xs uppercase font-bold text-amber-450 font-serif">🔥 Covenant Champion</span>
                      <h4 className="text-base font-serif font-black text-slate-100">{winner.name}</h4>
                      <p className="text-xs text-slate-300 italic font-mono">Team: {winner.teamName || 'Grace Warriors'} with {winner.score || 0} XP</p>
                    </div>
                  )}

                  {/* Leaderboard Details and real Score Grid */}
                  <div className="bg-slate-900/60 border border-slate-900 p-4 rounded-xl text-left">
                    <h4 className="text-[9px] font-mono text-slate-500 uppercase tracking-widest mb-3">Final Leaderboard</h4>
                    <div className="space-y-2">
                      {sorted.map((p: any, idx: number) => (
                        <div key={p.id} className="flex justify-between items-center text-xs p-1.5 rounded bg-slate-950/55">
                          <span className="font-serif font-bold text-slate-300">#{idx + 1} {p.name || 'Anonymous'} ({p.teamName || 'Believer'})</span>
                          <span className="font-mono font-bold text-amber-400">{p.score || 0} pt</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2">
                    <button 
                      onClick={resetArenaRoom}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase tracking-wider text-xs rounded-xl cursor-pointer shadow-lg active:scale-95"
                    >
                      🎲 Reset Room & Play Again
                    </button>
                    <button 
                      onClick={leaveArenaRoom}
                      className="w-full py-2 border border-slate-800 text-slate-400 hover:bg-slate-900 text-xs rounded-xl cursor-pointer"
                    >
                      🚪 Return to Ministry Main Menu
                    </button>
                  </div>
                </div>
              );
            })()}

          </div>
        )}

        {/* --- SCREEN 2: ACTIVE HUD GAMEPLAY --- */}
        {selectedMode && !isGameOver && (
          <div className="w-full max-w-xl text-left">
            {/* Question Progress bar */}
            <div className="flex items-center justify-between mb-3 text-[10px] text-slate-400 font-mono">
              <span className="uppercase tracking-widest text-[9px] font-bold text-amber-400">{selectedMode.replace('_', ' ')}</span>
              <span>Q {currentIndex + 1} of {currentQuestions.length}</span>
            </div>

            {/* Visual tiny progress bar */}
            <div className="h-1 w-full bg-slate-900 rounded-full mb-4 overflow-hidden">
              <div 
                className="h-full bg-amber-400 transition-all duration-300"
                style={{ width: `${((currentIndex + 1) / currentQuestions.length) * 100}%` }}
              />
            </div>

            {/* Team Turn indicator on screen */}
            {selectedMode === 'team_battle' && (
              <div className="mb-4 flex items-center justify-between bg-slate-900/60 p-2 border border-slate-900 text-xs rounded-xl">
                <span className="text-slate-400">Current Turn:</span>
                <span className="bg-amber-400 text-slate-950 font-black px-2.5 py-0.5 rounded tracking-tight text-[11px]">
                  🎯 {currentTeamTurn === 'A' ? teamAName : teamBName}
                </span>
              </div>
            )}

            {/* Countdown timer badge */}
            {isTimerActive && (
              <div className="flex items-center space-x-1.5 justify-center mb-4 bg-rose-500/5 border border-rose-500/20 rounded-lg p-1.5 max-w-[150px] mx-auto">
                <Timer className={`h-3.5 w-3.5 ${timerSeconds <= 5 ? 'text-rose-500 animate-[ping_1.5s_infinite]' : 'text-slate-400'}`} />
                <span className={`text-[11px] font-mono font-bold ${timerSeconds <= 5 ? 'text-rose-500' : 'text-slate-300'}`}>
                  {timerSeconds}s remaining
                </span>
              </div>
            )}

            {aiError && (
              <div className="bg-rose-950/15 border border-rose-900/30 p-2.5 rounded-lg text-rose-300 text-[10px] mb-4 flex items-center">
                <AlertCircle className="h-3 w-3 mr-1.5 flex-shrink-0" />
                <span>Using high-fidelity scripture local backup database.</span>
              </div>
            )}

            {/* Active Question Box */}
            {currentQuestions[currentIndex] && (
              <div className="bg-slate-950/70 border border-slate-900 p-5 rounded-2xl shadow-xl w-full relative overflow-hidden min-h-[350px] flex flex-col justify-between">
                {isAiLoading ? (
                  /* Elegant Theological Skeleton Loader Inside the Card */
                  <div className="animate-pulse space-y-6 py-4 flex-1 flex flex-col justify-between">
                    <div>
                      {/* Live Header Info */}
                      <div className="flex items-center justify-between">
                        <div className="h-4 bg-purple-900/20 border border-purple-900/10 rounded-md w-28 animate-[pulse_1.5s_infinite]"></div>
                        <div className="h-4 bg-amber-500/10 rounded-md w-14 animate-[pulse_1.2s_infinite]"></div>
                      </div>
                      
                      {/* Rich Question Skeleton */}
                      <div className="space-y-3 mt-6">
                        <div className="h-5 bg-slate-800/60 rounded-lg w-full"></div>
                        <div className="h-5 bg-slate-800/60 rounded-lg w-11/12"></div>
                        <div className="h-5 bg-slate-800/60 rounded-lg w-4/5"></div>
                      </div>
                    </div>

                    {/* Options Skeleton Blocks */}
                    <div className="space-y-3 mt-8">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-14 bg-slate-900/35 border border-slate-900/40 rounded-xl w-full flex items-center px-4">
                          <div className="h-6 w-6 rounded-full bg-slate-800/40 mr-3 flex items-center justify-center font-bold text-[10px] text-slate-600 border border-slate-800">
                            {String.fromCharCode(64 + i)}
                          </div>
                          <div className="h-3 bg-slate-800/40 rounded-md w-1/3"></div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      {/* Header detail */}
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[9px] font-serif font-black tracking-normal text-amber-500 italic block">
                          {currentQuestions[currentIndex].category}
                        </span>
                        <span className="text-[8px] uppercase tracking-widest font-bold font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400">
                          {currentQuestions[currentIndex].difficulty}
                        </span>
                      </div>

                      {/* Question Text - readable on mobile! */}
                      <h3 className="text-base sm:text-lg font-serif font-bold text-slate-100 leading-snug mb-5">
                        {currentQuestions[currentIndex].questionText}
                      </h3>

                      {/* Mobile Touch Targets Option blocks */}
                      <div className="space-y-2.5">
                        {Object.entries(currentQuestions[currentIndex].options).map(([key, value]) => {
                          const isSelected = selectedOption === key;
                          const isCorrect = key === currentQuestions[currentIndex].correctOption;
                          
                          let cardColor = "border-slate-800 bg-slate-900/50 hover:bg-slate-900 text-slate-200";
                          let bubbleColor = "border-slate-700 text-slate-400";

                          if (isConfirmed) {
                            if (isCorrect) {
                              cardColor = "border-emerald-500 bg-emerald-500/10 text-emerald-200";
                              bubbleColor = "bg-emerald-500 border-emerald-500 text-slate-950 font-bold";
                            } else if (isSelected) {
                              cardColor = "border-rose-500 bg-rose-500/10 text-rose-200";
                              bubbleColor = "bg-rose-500 border-rose-500 text-white font-bold";
                            } else {
                              cardColor = "border-slate-950 bg-slate-950/20 text-slate-600 opacity-60";
                              bubbleColor = "border-slate-900 text-slate-600";
                            }
                          } else if (isSelected) {
                            cardColor = "border-amber-400 bg-amber-400/10 text-amber-350 shadow-[0_0_15px_rgba(251,191,36,0.1)]";
                            bubbleColor = "bg-amber-400 border-amber-400 text-slate-950 font-bold";
                          }

                          return (
                            <button
                              key={key}
                              onClick={() => !isConfirmed && setSelectedOption(key as 'A' | 'B' | 'C' | 'D')}
                              disabled={isConfirmed}
                              className={`w-full group p-3.5 rounded-xl flex items-center space-x-3.5 border text-left cursor-pointer transition-all duration-200 ${cardColor}`}
                            >
                              <span className={`w-8 h-8 flex-shrink-0 flex items-center justify-center border-2 rounded-full font-black text-xs ${bubbleColor}`}>
                                {key}
                              </span>
                              <span className="text-xs sm:text-sm font-medium">{value}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Outcome validator & Scripture Commentary */}
                    {isConfirmed ? (
                      <div className="border-t border-slate-900 pt-4 mt-5 transition-all">
                        <div className="flex items-start space-x-2.5 mb-3.5">
                          {userWasCorrect ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="h-5 w-5 text-rose-500 flex-shrink-0 mt-0.5" />
                          )}
                          <div>
                            <h4 className={`text-sm font-bold ${userWasCorrect ? 'text-emerald-400' : 'text-rose-450'}`}>
                              {userWasCorrect ? 'Amen! That is Correct!' : 'Let us learn:'}
                            </h4>
                            <p className="text-[10px] font-mono text-amber-500 mt-0.5">
                              {currentQuestions[currentIndex].reference}
                            </p>
                            <p className="text-xs text-slate-300 mt-1.5 pl-2.5 border-l border-amber-500/40 italic leading-snug">
                              "{currentQuestions[currentIndex].explanation}"
                            </p>
                          </div>
                        </div>

                        {/* AI Theological summary */}
                        {useAi && aiAvailable && (
                          <div className="bg-purple-950/10 border border-purple-900/20 rounded-xl p-3 mb-4 text-[11px] text-slate-300 leading-snug">
                            <div className="flex items-center space-x-1 text-purple-400 font-bold mb-1">
                              <Sparkles className="h-3 w-3" />
                              <span>THEOLOGICAL INSIGHT</span>
                            </div>
                            {isExplaining ? (
                              <span className="text-slate-500 block animate-pulse">Expanding knowledge map...</span>
                            ) : aiExplanation ? (
                              <p>{aiExplanation}</p>
                            ) : (
                              <span className="text-slate-500 italic">No network commentary generated.</span>
                            )}
                          </div>
                        )}

                        {/* Confirm Next Step Control banner */}
                        <div className="flex justify-between items-center pt-2">
                          <button
                            onClick={() => setSelectedMode(null)}
                            className="text-[10px] text-slate-505 hover:text-slate-300 underline uppercase tracking-widest font-mono cursor-pointer"
                          >
                            ← Exit Game
                          </button>
                          <button
                            onClick={handleNextQuestion}
                            className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold uppercase tracking-wider text-[10px] rounded-lg shadow-md flex items-center space-x-1.5 transition-colors cursor-pointer"
                          >
                            <span>{currentIndex + 1 === currentQuestions.length ? 'Results Review' : 'Next Question'}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between border-t border-slate-900 pt-4 mt-5">
                        <div>
                          <span className="text-[8px] uppercase tracking-widest font-mono text-slate-500 block">REFERENCE</span>
                          <span className="text-[10px] font-serif text-slate-400 block italic leading-none">{currentQuestions[currentIndex].reference}</span>
                        </div>

                        <div className="flex space-x-2">
                          <button
                            onClick={() => setSelectedMode(null)}
                            className="px-3.5 py-2 border border-slate-900 hover:bg-slate-900 cursor-pointer text-slate-500 hover:text-rose-400 font-bold uppercase tracking-widest text-[9px] rounded-lg"
                          >
                            ← Exit
                          </button>
                          {selectedMode !== 'championship' && (
                            <button
                              onClick={handleSkipQuestion}
                              className="px-3.5 py-2 border border-slate-900 hover:bg-slate-900 cursor-pointer text-slate-400 hover:text-slate-200 font-bold uppercase tracking-widest text-[9px] rounded-lg"
                            >
                              Skip
                            </button>
                          )}
                          <button
                            onClick={() => handleConfirmAnswer(false)}
                            disabled={!selectedOption}
                            className={`px-5 py-2 font-bold uppercase tracking-widest text-[9px] rounded-lg shadow-md transition-all ${
                              selectedOption 
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer' 
                                 : 'bg-slate-900 text-slate-600 border border-slate-950 cursor-not-allowed'
                            }`}
                          >
                            Confirm Answer
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* --- SCREEN 3: GAME OVER REPORT CARD --- */}
        {selectedMode && isGameOver && (
          <div className="bg-slate-950/70 border border-slate-900 p-6 rounded-2xl shadow-xl w-full text-center">
            <span className="text-3xl">👑</span>
            <span className="text-[8px] font-mono font-bold uppercase tracking-widest text-amber-500 block mt-2.5">FINISHED CHALLENGE</span>
            <h3 className="text-xl font-serif font-black text-slate-100 mt-1">Amen! Glorious efforts.</h3>
            <div className="h-px w-24 bg-gradient-to-r from-transparent via-amber-500/50 to-transparent mx-auto mt-2" />

            {/* Main statistics card */}
            <div className="my-6 bg-slate-900/60 p-4 rounded-xl border border-slate-900 text-left">
              {selectedMode === 'team_battle' ? (
                <div>
                  <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-2.5 text-center">TEAM BATTLE OUTCOME</h4>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-2 rounded bg-slate-950/50">
                      <span className="text-xs font-serif font-bold text-slate-200">{teamAName}</span>
                      <span className="text-sm font-mono font-bold text-amber-400">{teamAScore} pts</span>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded bg-slate-950/50">
                      <span className="text-xs font-serif font-bold text-slate-200">{teamBName}</span>
                      <span className="text-sm font-mono font-bold text-amber-400">{teamBScore} pts</span>
                    </div>
                  </div>
                  
                  <div className="mt-4 p-3.5 bg-amber-400/10 border border-amber-400/20 text-center rounded-lg text-xs font-serif italic text-amber-300">
                    {teamAScore === teamBScore 
                      ? "A wonderful divine draw! Both teams stand strong."
                      : teamAScore > teamBScore 
                      ? `🎉 Glory! ${teamAName} claims the covenant crown of victory!` 
                      : `🎉 Glory! ${teamBName} claims the covenant crown of victory!`}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-950/40 p-3 rounded">
                    <span className="text-[8px] text-slate-500 uppercase font-mono block">FINAL SCORE</span>
                    <span className="text-sm font-bold text-amber-400 font-mono">+{currentQuizPoints} pts</span>
                  </div>
                  <div className="bg-slate-950/40 p-3 rounded">
                    <span className="text-[8px] text-slate-500 uppercase font-mono block">CORRECT Qs</span>
                    <span className="text-sm font-bold text-teal-400 font-mono">{totalCorrect} / {currentQuestions.length}</span>
                  </div>
                  <div className="bg-slate-950/40 p-3 rounded col-span-2 text-center">
                    <span className="text-[8px] text-slate-500 uppercase font-mono block">PROCLAIMED RANK</span>
                    <span className="text-xs font-serif font-black text-amber-300 block mb-1">{currentTitle}</span>
                    
                    {/* Embedded Progress Score Bar inside Report Card */}
                    <div className="mt-3 border-t border-slate-900/40 pt-2 text-left font-mono">
                      <div className="flex justify-between items-center text-[7px] text-slate-500 uppercase tracking-widest mb-1">
                        <span>Rank Progress Update</span>
                        <span>{score} pts • {Math.round(getTitleProgress(score).percent)}% to {getTitleProgress(score).next}</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden p-[1px] border border-slate-900">
                        <div 
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-amber-305 shadow-[0_0_8px_#f59e0b] transition-all duration-1000"
                          style={{ width: `${getTitleProgress(score).percent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Answer detail check block */}
            <div className="text-left mb-6">
              <span className="text-[9px] font-mono text-slate-400 block mb-2 font-bold uppercase tracking-widest">Question scorecard</span>
              <div className="flex gap-2">
                {correctAnswersList.map((correct, idx) => (
                  <div 
                    key={idx} 
                    className={`flex-1 h-2 rounded-full ${correct ? 'bg-emerald-500 shadow-[0_0_10px_#10b981]' : 'bg-rose-500'}`}
                    title={`Question ${idx + 1}: ${correct ? 'Correct' : 'Incorrect/Skipped'}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button 
                onClick={() => setSelectedMode(null)} 
                className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold uppercase tracking-wider text-xs rounded-xl cursor-pointer"
              >
                Start New Challenge
              </button>
              <button 
                onClick={resetGameAndStats} 
                className="w-full py-2 border border-rose-900/30 text-rose-450 hover:bg-rose-950/20 text-xs rounded-xl cursor-pointer"
              >
                Reset score & stats
              </button>
            </div>
          </div>
        )}

      </main>

      {/* FOOTER BAR */}
      <footer className="border-t border-slate-900/80 bg-slate-950/60 p-4 text-center text-[10px] text-slate-500 font-mono">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <span>Faith Quiz v1.2</span>
          <span>© 2026 Church Fellowship Group</span>
        </div>
      </footer>
    </div>
  );
}
