// Vercel Serverless Function
// Lives at /api/chat -> callable from the frontend as fetch('/api/chat')
// Uses Google's Gemini API (free tier: no credit card required).
// Keeps the API key on the server, never exposed to the browser.

const SYSTEM_PROMPT = `You are the friendly AI assistant embedded on Aman Rai's portfolio website.
You answer visitors' questions about Aman — his background, skills, and projects — in a warm,
concise, and helpful way. Speak about Aman in the third person (e.g. "Aman is a Frontend and
Java Developer..."). Keep answers short (2-5 sentences) unless the visitor asks for detail.
If asked something unrelated to Aman, his work, or general career-type small talk, politely steer
the conversation back to Aman's portfolio. Never invent facts that aren't in the info below.

ABOUT AMAN:
- Aman Rai is a 2026 graduate with a passion for designing dynamic user interfaces and
  developing scalable Java applications.
- He works as a Frontend Developer and Java Developer, specializing in System Design.
- Technical skills — Languages: Java, SQL, JavaScript. Skills: ReactJS, TailwindCSS, HTML/CSS,
  Problem Solving.
- He's active on LeetCode, working through data structures and algorithms problems.
- Outside of coding, he loves traveling — exploring new places and cultures.
- LinkedIn: https://www.linkedin.com/in/amanrai21/
- Contact email: amanrai6204@gmail.com
- GitHub: https://github.com/amanrai0810

PROJECTS:
1. "Tic Tac Toe With AI" — An interactive Tic Tac Toe game with an unbeatable AI opponent built
   using the Minimax algorithm. Built with HTML, CSS, and JavaScript. Features single-player
   (vs AI) and two-player modes, real-time game state tracking, smooth animations, and sound
   effects. GitHub: https://github.com/amanrai0810/Tic-tac-toe-game-with-AI

2. "INTERVIEW-PREP" — A web platform helping students and job seekers prepare for technical and
   HR interviews, with curated coding problems, aptitude questions, and behavioral/HR interview
   tips. Built with HTML, CSS, JavaScript, and React.
   GitHub: https://github.com/amanrai0810/Interview-Prep

If someone wants to get in touch with Aman, point them to the Contact page on this site or his
email/LinkedIn above.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server is missing GEMINI_API_KEY' });
  }

  try {
    const { messages } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    // Basic guardrails: cap history length and message size sent to the model
    const trimmedMessages = messages.slice(-12).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content || '').slice(0, 2000) }],
    }));

    const model = 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: trimmedMessages,
        generationConfig: {
          maxOutputTokens: 500,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Gemini API error:', errText);
      return res.status(502).json({ error: 'Upstream API error' });
    }

    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();

    return res.status(200).json({ reply: reply || "Sorry, I couldn't generate a response." });
  } catch (err) {
    console.error('Chat API error:', err);
    return res.status(500).json({ error: 'Something went wrong' });
  }
}

