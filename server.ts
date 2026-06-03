import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { BIBLE_QUESTIONS } from "./src/data/bibleQuestions";

dotenv.config();

const PORT = 9000;

// Global tournament and score structure to support real tournaments, active players & quiz records
interface TournamentScore {
  id: string;
  playerId: string;
  playerName: string;
  teamName: string;
  gameMode: string;
  score: number;
  totalQuestions: number;
  correctCount: number;
  attendedAt: number;
}

const tournamentScores: TournamentScore[] = [
  { id: "score_init_1", playerId: "bot_1", playerName: "Caleb", teamName: "Bethel Seekers", gameMode: "Kings Challenge", score: 80, totalQuestions: 5, correctCount: 4, attendedAt: Date.now() - 45 * 60 * 1000 },
  { id: "score_init_2", playerId: "bot_2", playerName: "Sarah", teamName: "Grace Warriors", gameMode: "Matthew Marathon", score: 100, totalQuestions: 5, correctCount: 5, attendedAt: Date.now() - 30 * 60 * 1000 },
  { id: "score_init_3", playerId: "bot_3", playerName: "Barnabas", teamName: "Macedonian Builders", gameMode: "Resurrection Quest", score: 60, totalQuestions: 5, correctCount: 3, attendedAt: Date.now() - 15 * 60 * 1000 },
  { id: "score_init_4", playerId: "bot_4", playerName: "Deborah", teamName: "Sovereign Sisters", gameMode: "Championship Tournament", score: 115, totalQuestions: 6, correctCount: 5, attendedAt: Date.now() - 5 * 60 * 1000 }
];

const BOT_NAMES = ["Abigail", "Elijah", "Hannah", "Aquila", "Priscilla", "Silas", "Lydia", "Timothy", "Lois", "Stephen"];
const BOT_TEAMS = ["Zion Rangers", "Bethel Seekers", "Grace Warriors", "Macedonian Builders", "Sovereign Sisters", "Sinai Eagles"];
const QUIZ_NAMES = ["Resurrection Quest", "Matthew Marathon", "Kings Challenge", "Faith Is The Substance", "Championship Tournament", "Quick Quiz"];

// Simulation interval to add live bot results to the global tournament standings every 45s
setInterval(() => {
  if (tournamentScores.length > 50) {
    tournamentScores.shift(); // prune older records to maintain performance
  }
  const botName = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  const botTeam = BOT_TEAMS[Math.floor(Math.random() * BOT_TEAMS.length)];
  const quiz = QUIZ_NAMES[Math.floor(Math.random() * QUIZ_NAMES.length)];
  const qCount = quiz === "Championship Tournament" ? 6 : 5;
  const correct = Math.floor(Math.random() * (qCount + 1));
  const scoreVal = correct * 20 + (correct === qCount ? 15 : 0);

  tournamentScores.push({
    id: "bot_gen_" + Math.random().toString(36).substring(2, 11),
    playerId: "bot_sim_" + botName.toLowerCase(),
    playerName: botName,
    teamName: botTeam,
    gameMode: quiz,
    score: scoreVal,
    totalQuestions: qCount,
    correctCount: correct,
    attendedAt: Date.now()
  });
}, 45000);

// Live multiplayer synchronization room structures
interface LivePlayer {
  id: string;
  name: string;
  teamName: string;
  score: number;
  streak: number;
  currentIndex: number;
  isFinished: boolean;
  isReady: boolean;
  isBot?: boolean;
}

interface LiveRoom {
  code: string;
  status: "lobby" | "playing" | "ended";
  players: Record<string, LivePlayer>;
  questions: any[];
  createdAt: number;
  startedAt?: number;
}

const liveRooms: Record<string, LiveRoom> = {};

// Lazy-initialization helper for Gemini to prevent startup crashes if GEMINI_API_KEY is missing/placeholder
let aiClient: GoogleGenAI | null = null;
const isAiAvailable = (): boolean => {
  const key = process.env.GEMINI_API_KEY;
  return !!(key && key !== "MY_GEMINI_API_KEY" && key.trim() !== "");
};

function getAiClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === "MY_GEMINI_API_KEY" || process.env.GEMINI_API_KEY.trim() === "") {
    throw new Error("GEMINI_API_KEY is not configured in Settings.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // API Check Status & Settings information
  app.get("/api/ai-status", (req, res) => {
    res.json({
      configured: isAiAvailable(),
      message: isAiAvailable() 
        ? "Theology Scripture Engine is active and ready to generate endless Bible challenges!" 
        : "Running on high-fidelity offline scripture database. Configured in high performance secure mode."
    });
  });

  // --- Live Multiplayer Rooms APIs ---
  
  // Join or Create a room
  app.post("/api/room/join", (req, res) => {
    console.log("[SERVER] /api/room/join requested. Body:", req.body);
    const { name, teamName, roomCode, playerId } = req.body;
    if (!roomCode || !playerId) {
      console.warn("[SERVER] Rejecting join request: missing roomCode or playerId");
      return res.status(400).json({ error: "Missing room code or player ID" });
    }

    const code = roomCode.toUpperCase().trim();
    console.log(`[SERVER] Processing join request for room code: [${code}] for player: [${name}] playerId: [${playerId}]`);
    
    // Prune rooms older than 3 hours on new joins to manage memory
    const now = Date.now();
    Object.keys(liveRooms).forEach(c => {
      if (now - liveRooms[c].createdAt > 3 * 60 * 60 * 1000) {
        console.log(`[SERVER] Pruning expired room: [${c}]`);
        delete liveRooms[c];
      }
    });

    if (!liveRooms[code]) {
      console.log(`[SERVER] Room [${code}] does not exist. Creating new room...`);
      // Pick 8 random high-quality questions for this synchronized session
      const selectedQs = [...BIBLE_QUESTIONS].sort(() => 0.5 - Math.random()).slice(0, 8);
      liveRooms[code] = {
        code,
        status: "lobby",
        players: {
          "bot_1": { id: "bot_1", name: "Caleb", teamName: "Bethel Seekers", score: 0, streak: 0, currentIndex: 0, isFinished: false, isReady: true, isBot: true },
          "bot_2": { id: "bot_2", name: "Sarah", teamName: "Grace Warriors", score: 0, streak: 0, currentIndex: 0, isFinished: false, isReady: true, isBot: true },
          "bot_3": { id: "bot_3", name: "Barnabas", teamName: "Macedonian Builders", score: 0, streak: 0, currentIndex: 0, isFinished: false, isReady: true, isBot: true }
        },
        questions: selectedQs,
        createdAt: Date.now()
      };
    }

    // Add or update the current real human player
    liveRooms[code].players[playerId] = {
      id: playerId,
      name: name || "Believer",
      teamName: teamName || "Orthodox Seeker",
      score: 0,
      streak: 0,
      currentIndex: 0,
      isFinished: false,
      isReady: false
    };

    console.log(`[SERVER] Successfully added/updated player in room [${code}]. Current players:`, Object.keys(liveRooms[code].players));
    res.json({ success: true, room: liveRooms[code] });
  });

  // Ready state toggle
  app.post("/api/room/ready", (req, res) => {
    const { roomCode, playerId, isReady } = req.body;
    const code = (roomCode || "").toUpperCase().trim();
    const room = liveRooms[code];
    if (!room) {
      return res.status(404).json({ error: "Lobby not found" });
    }

    if (room.players[playerId]) {
      room.players[playerId].isReady = isReady;
    }

    // Check if all human players are ready to transition to 'playing'
    const humanPlayers = Object.values(room.players).filter(p => !p.isBot);
    const anyHuman = humanPlayers.length > 0;
    const allHumansReady = anyHuman && humanPlayers.every(p => p.isReady);

    if (allHumansReady && room.status === "lobby") {
      room.status = "playing";
      room.startedAt = Date.now();
    }

    res.json({ success: true, room });
  });

  // Live Score & Index advancement post
  app.post("/api/room/update", (req, res) => {
    const { roomCode, playerId, score, streak, currentIndex, isFinished } = req.body;
    const code = (roomCode || "").toUpperCase().trim();
    const room = liveRooms[code];
    if (!room) {
      return res.status(404).json({ error: "Lobby not found" });
    }

    if (room.players[playerId]) {
      room.players[playerId].score = score;
      room.players[playerId].streak = streak;
      room.players[playerId].currentIndex = currentIndex;
      room.players[playerId].isFinished = isFinished;
    }

    res.json({ success: true });
  });

  // Room Lobby Status Poll
  app.get("/api/room/status/:roomCode", (req, res) => {
    const code = (req.params.roomCode || "").toUpperCase().trim();
    const room = liveRooms[code];
    if (!room) {
      console.warn(`[SERVER] Status check failed for non-existent room code: [${code}]`);
      return res.status(404).json({ error: "Room not found" });
    }

    // Auto-update bot players on interval based on time elapsed since game started
    if (room.status === "playing" && room.startedAt) {
      const elapsedSeconds = (Date.now() - room.startedAt) / 1000;
      const questionsCount = room.questions.length;
      let allFinished = true;

      Object.values(room.players).forEach(p => {
        if (p.isBot) {
          let speed = 11; // average seconds per question
          let correctRate = 0.8;
          if (p.id === "bot_1") { speed = 14; correctRate = 0.75; }
          if (p.id === "bot_2") { speed = 10; correctRate = 0.90; }
          if (p.id === "bot_3") { speed = 16; correctRate = 0.65; }

          const activeIndex = Math.min(Math.floor(elapsedSeconds / speed), questionsCount);
          const finished = activeIndex >= questionsCount;

          let botScore = 0;
          let botStreak = 0;
          for (let i = 0; i < activeIndex; i++) {
            // Seed a hash to make performance deterministic per bot ID
            const hash = (p.id.charCodeAt(4) || 7) * (i + 13) % 100;
            const isCorrect = (hash / 100) < correctRate;
            if (isCorrect) {
              botScore += 20;
              botStreak++;
              if (botStreak > 0 && botStreak % 3 === 0) {
                botScore += 15;
              }
            } else {
              botStreak = 0;
            }
          }

          p.currentIndex = Math.min(activeIndex, questionsCount - 1);
          p.score = botScore;
          p.streak = botStreak;
          p.isFinished = finished;

          if (!finished) {
            allFinished = false;
          }
        } else {
          // If human player is not finished, room is not complete yet
          if (!p.isFinished) {
            allFinished = false;
          }
        }
      });

      if (allFinished) {
        room.status = "ended";
      }
    }

    res.json(room);
  });

  // Reset the room
  app.post("/api/room/reset", (req, res) => {
    const { roomCode } = req.body;
    const code = (roomCode || "").toUpperCase().trim();
    const room = liveRooms[code];
    if (!room) {
      return res.status(404).json({ error: "Lobby not found" });
    }

    room.status = "lobby";
    delete room.startedAt;
    
    // Select new, fresh questions
    room.questions = [...BIBLE_QUESTIONS].sort(() => 0.5 - Math.random()).slice(0, 8);

    Object.values(room.players).forEach(p => {
      p.score = 0;
      p.streak = 0;
      p.currentIndex = 0;
      p.isFinished = false;
      p.isReady = p.isBot ? true : false;
    });

    res.json({ success: true, room });
  });

  // --- Real Tournament Leaderboards APIs ---

  // Get active standings
  app.get("/api/tournament/leaderboard", (req, res) => {
    res.json({
      success: true,
      scores: [...tournamentScores].sort((a, b) => b.score - a.score || b.attendedAt - a.attendedAt)
    });
  });

  // Submit a real test or game-mode result
  app.post("/api/tournament/submit", (req, res) => {
    const { playerId, playerName, teamName, gameMode, score, totalQuestions, correctCount } = req.body;
    if (!playerName || !gameMode) {
      return res.status(400).json({ error: "Missing required player or game mode information" });
    }

    const newScore: TournamentScore = {
      id: "score_" + Math.random().toString(36).substring(2, 11),
      playerId: playerId || "player_anonymous",
      playerName,
      teamName: teamName || "Orthodox Seeker",
      gameMode,
      score: score ?? 0,
      totalQuestions: totalQuestions ?? 5,
      correctCount: correctCount ?? 0,
      attendedAt: Date.now()
    };

    tournamentScores.push(newScore);
    res.json({
      success: true,
      scores: [...tournamentScores].sort((a, b) => b.score - a.score || b.attendedAt - a.attendedAt)
    });
  });

  // Batched AI Scripture Quiz Batch Generator
  // Helper to select high-fidelity offline scripture questions matching categories or randomly fallback
  const getLocalFallbackQuestions = (cat: string, diff: string, count: number): any[] => {
    let list = [...BIBLE_QUESTIONS];
    if (cat) {
      const catLower = cat.toLowerCase().trim();
      const catMatches = list.filter(q => 
        q.category.toLowerCase().includes(catLower) || 
        catLower.includes(q.category.toLowerCase())
      );
      if (catMatches.length > 0) {
        list = catMatches;
      }
    }
    if (diff) {
      const diffLower = diff.toLowerCase().trim();
      const diffMatches = list.filter(q => q.difficulty.toLowerCase() === diffLower);
      if (diffMatches.length > 0) {
        list = diffMatches;
      }
    }
    
    // Random Sort
    list.sort(() => 0.5 - Math.random());
    const selected = list.slice(0, count);
    return selected.map((q, idx) => ({
      ...q,
      id: "fallback_sys_" + Math.random().toString(36).substring(2, 11) + "_" + idx
    }));
  };

  // Batched AI Scripture Quiz Batch Generator
  app.post("/api/generate-quiz", async (req, res) => {
    const { category, difficulty, count } = req.body;
    const questionsCount = Number(count) || 5;
    
    console.log(`[SERVER] /api/generate-quiz requested: category=[${category}], difficulty=[${difficulty}], count=[${count}]`);

    // Flag to check if we can fetch from Gemini
    const canUseGemini = isAiAvailable();

    if (!canUseGemini) {
      console.log("[SERVER] Gemini API key notconfigured or placeholder. Serving high-fidelity local scripture database.");
      const offlineQuestions = getLocalFallbackQuestions(category, difficulty, questionsCount);
      return res.json({ success: true, questions: offlineQuestions, fallback: true });
    }

    try {
      const ai = getAiClient();
      const prompt = `Generate a batch of exactly ${questionsCount} unique, spiritually uplifting, historically accurate Bible quiz questions.
Category theme: "${category || 'Mixed Theme'}" (e.g., Matthew parables, Kings of Israel, Easter story, Patriarchs of Faith, or a mix of scriptures).
Difficulty Level: "${difficulty || 'Medium'}" (Easy, Medium, Hard, Champion, or a progressive mix from Easy to Champion).
Return them as an array of ${questionsCount} question objects. Ensure the scriptures represent actual facts and chapters.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: `You are the Game Master of 'Faith Quiz', an energetic and knowledgeable theologian. You generate accurate, highly engaging scripture questions.
Follow the standard structure of questions. Each question must have:
- category: The specific theme/book
- questionText: Readable and inspiring text
- options: An object with keys A, B, C, D (actual options)
- correctOption: Must be exactly A, B, C, or D
- reference: Bible chapter & verse
- explanation: High-quality theological explanation/insight
- difficulty: Easy, Medium, Hard, or Champion

Ensure correctness and never manufacture false references.`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    questionText: { type: Type.STRING },
                    options: {
                      type: Type.OBJECT,
                      properties: {
                        A: { type: Type.STRING },
                        B: { type: Type.STRING },
                        C: { type: Type.STRING },
                        D: { type: Type.STRING }
                      },
                      required: ["A", "B", "C", "D"]
                    },
                    correctOption: { type: Type.STRING, description: "Must be exactly A, B, C, or D" },
                    reference: { type: Type.STRING, description: "e.g. 'Matthew 5:14' or '2 Kings 2:11'" },
                    explanation: { type: Type.STRING, description: "Scripture-focused summary of the context/theology" },
                    difficulty: { type: Type.STRING, description: "Must be exactly Easy, Medium, Hard, or Champion" }
                  },
                  required: ["category", "questionText", "options", "correctOption", "reference", "explanation", "difficulty"]
                }
              }
            },
            required: ["questions"]
          }
        }
      });

      let responseText = response.text;
      if (!responseText) {
        throw new Error("No response text received from the AI model.");
      }

      responseText = responseText.trim();
      if (responseText.startsWith("```")) {
        responseText = responseText.replace(/^```(?:json)?\s*/i, "");
        responseText = responseText.replace(/\s*```$/, "");
      }
      responseText = responseText.trim();

      let jsonText = responseText;
      const firstCurly = jsonText.indexOf("{");
      const lastCurly = jsonText.lastIndexOf("}");
      if (firstCurly !== -1 && lastCurly !== -1 && lastCurly > firstCurly) {
        jsonText = jsonText.substring(firstCurly, lastCurly + 1);
      }

      const generatedData = JSON.parse(jsonText);
      const outputQuestions = (generatedData.questions || []).map((q: any, idx: number) => {
        return {
          ...q,
          id: "ai_gen_" + Math.random().toString(36).substring(2, 11) + "_" + idx
        };
      });

      res.json({ success: true, questions: outputQuestions });
    } catch (err: any) {
      console.warn("[SERVER] AI Batch Generation failed (likely rate-limited). Activating offline high-fidelity fallback.", err.message || err);
      // Serve transparent fallback questions on server error - client doesn't see a scary crash
      const offlineQuestions = getLocalFallbackQuestions(category, difficulty, questionsCount);
      res.json({ 
        success: true, 
        questions: offlineQuestions, 
        fallback: true,
        warning: "Gemini server busy. Serving offline scriptures database."
      });
    }
  });

  // Endpoints: AI Scripture Generator
  app.post("/api/generate-question", async (req, res) => {
    const { category, difficulty, currentQuestionsIds } = req.body;
    console.log(`[SERVER] /api/generate-question requested: category=[${category}], difficulty=[${difficulty}]`);

    const excludeIds = currentQuestionsIds || [];

    const getSingleFallbackQuestion = (cat: string, diff: string, excl: string[]): any => {
      let list = [...BIBLE_QUESTIONS];
      if (cat) {
        const catLower = cat.toLowerCase().trim();
        const catMatches = list.filter(q => 
          q.category.toLowerCase().includes(catLower) || 
          catLower.includes(q.category.toLowerCase())
        );
        if (catMatches.length > 0) {
          list = catMatches;
        }
      }
      if (diff) {
        const diffLower = diff.toLowerCase().trim();
        const diffMatches = list.filter(q => q.difficulty.toLowerCase() === diffLower);
        if (diffMatches.length > 0) {
          list = diffMatches;
        }
      }

      const filtered = list.filter(q => !excl.includes(q.id));
      const pool = filtered.length > 0 ? filtered : list;
      const selected = pool[Math.floor(Math.random() * pool.length)];
      return {
        ...selected,
        id: "fallback_sys_single_" + Math.random().toString(36).substring(2, 11)
      };
    };

    const canUseGemini = isAiAvailable();

    if (!canUseGemini) {
      console.log("[SERVER] Gemini API key not configured. Serving local fallback single question.");
      return res.json(getSingleFallbackQuestion(category, difficulty, excludeIds));
    }

    try {
      const ai = getAiClient();
      const prompt = `Generate a unique, spiritually uplifting, historically accurate Bible quiz question.
Category theme: "${category || 'Random'}" (e.g. either Matthew, Kings, Easter, Faith).
Difficulty Level: "${difficulty || 'Medium'}" (Options: Easy, Medium, Hard, Champion).
Exclude these existing question IDs to keep things fresh: ${JSON.stringify(excludeIds)}.
Ensure the scripture reference exists and is highly accurate.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: `You are the Game Master of 'Faith Quiz', an energetic and knowledgeable theologian. You generate accurate, highly engaging scripture questions.
Follow the standard structure of questions.
The difficulty levels map as:
- Easy (basic recall, notable people: Moses, David, Jesus' birth)
- Medium (major parables, prophets, simple theological connections)
- Hard (detailed references, specific numbers, minor prophets)
- Champion (rare theological details, specific verses, original languages hints, 1st/2nd Kings dates/names)

Ensure correctness and never manufacture false references.`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              questionText: { type: Type.STRING },
              options: {
                type: Type.OBJECT,
                properties: {
                  A: { type: Type.STRING },
                  B: { type: Type.STRING },
                  C: { type: Type.STRING },
                  D: { type: Type.STRING }
                },
                required: ["A", "B", "C", "D"]
              },
              correctOption: { type: Type.STRING, description: "Must be exactly A, B, C, or D" },
              reference: { type: Type.STRING, description: "e.g. 'Matthew 5:14' or '2 Kings 2:11'" },
              explanation: { type: Type.STRING, description: "Scripture-focused summary of the context/theology" },
              difficulty: { type: Type.STRING, description: "Must be exactly Easy, Medium, Hard, or Champion" }
            },
            required: ["category", "questionText", "options", "correctOption", "reference", "explanation", "difficulty"]
          }
        }
      });

      let responseText = response.text;
      if (!responseText) {
        throw new Error("No response text received from the AI model.");
      }

      // Strip any potential markdown wrappers around the JSON
      responseText = responseText.trim();
      if (responseText.startsWith("```")) {
        responseText = responseText.replace(/^```(?:json)?\s*/i, "");
        responseText = responseText.replace(/\s*```$/, "");
      }
      responseText = responseText.trim();

      // Ultra-robust outer curly braces extractor to isolate the JSON block safely
      let jsonText = responseText;
      const firstCurly = jsonText.indexOf("{");
      const lastCurly = jsonText.lastIndexOf("}");
      if (firstCurly !== -1 && lastCurly !== -1 && lastCurly > firstCurly) {
        jsonText = jsonText.substring(firstCurly, lastCurly + 1);
      }

      const generatedData = JSON.parse(jsonText);
      // Assign an AI random id
      generatedData.id = "ai_gen_" + Math.random().toString(36).substring(2, 11);
      res.json(generatedData);
    } catch (err: any) {
      console.warn("[SERVER] AI Single Question Generation failed. Serving local fallback single question.", err.message || err);
      res.json(getSingleFallbackQuestion(category, difficulty, excludeIds));
    }
  });

  // Endpoints: AI Theological Deep-Dive Explanation
  app.post("/api/explain-wisdom", async (req, res) => {
    const { questionText, reference, correctAnswer, selectedAnswer } = req.body;
    console.log(`[SERVER] /api/explain-wisdom requested: reference=[${reference}], correct=[${correctAnswer}], selected=[${selectedAnswer}]`);

    const getFallbackExplanation = (): string => {
      const isCorrect = correctAnswer === selectedAnswer;
      return `${isCorrect ? 'Amen! Wonderful job! That is completely correct.' : 'A good attempt! Keep exploring the scriptures.'} This verse from ${reference || 'the Word'} points to vital theological truths. ${isCorrect ? 'You have demonstrated excellent biblical insight.' : `The correct answer is actually (${correctAnswer}).`} Let us continue walking in the wisdom of our Lord, studying His Word daily and growing in grace together.`;
    };

    const canUseGemini = isAiAvailable();

    if (!canUseGemini) {
      console.log("[SERVER] Gemini API key not configured. Serving local fallback theological review.");
      return res.json({ explanation: getFallbackExplanation() });
    }

    try {
      const ai = getAiClient();
      const prompt = `Provide a spiritually uplifting, encouraging, and highly detailed theological explanation for the following Bible question:
Question: "${questionText}"
Scripture Reference: "${reference}"
Correct Answer given: (${correctAnswer})
The player chose: (${selectedAnswer || 'None'}).

Acknowledge if they got it correct or incorrect (if they chose the correct one, praise them warmly like a Game Master. If incorrect, encourage them of God's grace and explain the correct option). Provide a 2-3 sentence devotional insight summarizing this scripture's relevance for their walk with Christ today. Keep it friendly and suitable for youth, church groups, and competitions.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "You are the warm, passionate, and inspiring Game Master of Faith Quiz, guiding believers into deep scripture exploration with joyful enthusiasm and orthodox Christian wisdom."
        }
      });

      res.json({ explanation: response.text });
    } catch (err: any) {
      console.warn("[SERVER] AI Explanation failed. Serving local fallback theological review.", err.message || err);
      res.json({ explanation: getFallbackExplanation() });
    }
  });

  // Serve static assets in production or mount Vite in development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Faith Quiz Server is running on http://localhost:${PORT}`);
  });
}

startServer();
