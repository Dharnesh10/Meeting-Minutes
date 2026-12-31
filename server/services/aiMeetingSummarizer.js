// server/services/aiMeetingSummarizer.js
const SUMMARY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    overview: { type: 'STRING' },
    discussionPoints: { type: 'ARRAY', items: { type: 'STRING' } },
    decisions: { type: 'ARRAY', items: { type: 'STRING' } },
    actionItems: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          responsible: { type: 'STRING' },
          task: { type: 'STRING' },
          deadline: { type: 'STRING' }
        },
        required: ['responsible', 'task', 'deadline']
      }
    },
    pendingItems: { type: 'ARRAY', items: { type: 'STRING' } },
    conclusion: { type: 'STRING' }
  },
  required: [
    'overview',
    'discussionPoints',
    'decisions',
    'actionItems',
    'pendingItems',
    'conclusion'
  ]
};

function buildFallbackSummary(label, lines) {
  if (!lines.length) {
    return {
      overview: `No ${label} points were recorded for this meeting.`,
      discussionPoints: [],
      decisions: [],
      actionItems: [],
      pendingItems: [],
      conclusion: 'No content was available to summarize.',
      generatedAt: new Date(),
      model: 'fallback-extractive'
    };
  }

  return {
    overview: `Configured GEMINI_API_KEY is missing or unreachable. Showing ${lines.length} raw ${label} point(s) until Gemini summarization is active.`,
    discussionPoints: lines.slice(0, 12),
    decisions: [],
    actionItems: [],
    pendingItems: [],
    conclusion: 'Add GEMINI_API_KEY in server/.env (and Render env vars) to enable full AI rephrasing and action-item extraction.',
    generatedAt: new Date(),
    model: 'fallback-extractive'
  };
}

async function summarizeWithGemini({ label, meetingTitle, participants = [], entries }) {
  const cleanedLines = (entries || [])
    .map((e) => {
      const text = String(e?.content || e?.text || '').trim();
      if (!text) return '';
      const speaker =
        e?.speakerName ||
        (e?.createdBy?.firstName
          ? `${e.createdBy.firstName} ${e.createdBy.lastName || ''}`.trim()
          : '');
      return speaker ? `${speaker}: ${text}` : text;
    })
    .filter(Boolean);

  if (!cleanedLines.length) {
    return buildFallbackSummary(label, []);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildFallbackSummary(label, cleanedLines);
  }

  const model = process.env.GEMINI_SUMMARY_MODEL || 'gemini-2.5-flash';
  const participantNames = participants
    .map((p) =>
      typeof p === 'string'
        ? p
        : `${p?.user?.firstName || p?.firstName || ''} ${p?.user?.lastName || p?.lastName || ''}`.trim()
    )
    .filter(Boolean);

  const prompt = [
    'You are an expert executive meeting assistant.',
    'Do NOT copy sentences verbatim. Synthesize, group, and rephrase the input into clear, concise, professional meeting minutes.',
    `Meeting Title: ${meetingTitle || 'Meeting'}`,
    participantNames.length ? `Participants: ${participantNames.join(', ')}` : '',
    `Source: ${label}`,
    '',
    'Return structured JSON matching the schema with:',
    '- overview: A short paragraph summarizing the purpose and scope of the meeting.',
    '- discussionPoints: Concise, rephrased bullet points of what was discussed (merge duplicates/related lines).',
    '- decisions: Concrete decisions agreed upon during the meeting.',
    '- actionItems: Array of { responsible, task, deadline } extracted from commitments. Use "Unassigned" or "TBD" if not explicitly mentioned.',
    '- pendingItems: Unfinished or follow-up work still pending.',
    '- conclusion: 1–2 sentences summarizing current progress and immediate next priorities.',
    '',
    'Input Entries:',
    cleanedLines.map((line, idx) => `${idx + 1}. ${line}`).join('\n')
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: SUMMARY_SCHEMA,
            temperature: 0.25
          }
        })
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini API returned ${res.status}: ${errBody.slice(0, 200)}`);
    }

    const payload = await res.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);

    return {
      overview: String(parsed.overview || '').trim(),
      discussionPoints: Array.isArray(parsed.discussionPoints)
        ? parsed.discussionPoints.map(String)
        : [],
      decisions: Array.isArray(parsed.decisions) ? parsed.decisions.map(String) : [],
      actionItems: Array.isArray(parsed.actionItems)
        ? parsed.actionItems.map((item) => ({
            responsible: String(item?.responsible || 'Unassigned').trim(),
            task: String(item?.task || '').trim(),
            deadline: String(item?.deadline || 'TBD').trim()
          }))
        : [],
      pendingItems: Array.isArray(parsed.pendingItems) ? parsed.pendingItems.map(String) : [],
      conclusion: String(parsed.conclusion || '').trim(),
      generatedAt: new Date(),
      model
    };
  } catch (err) {
    console.error(`[AI Summarizer] ${label} fallback:`, err.message);
    return buildFallbackSummary(label, cleanedLines);
  }
}

async function generateDualMeetingSummaries({ meeting, scribeMinutes = [], transcriptEntries = [] }) {
  const participants = Array.isArray(meeting?.attendees) ? meeting.attendees : [];
  const [scribeSummary, transcriptSummary] = await Promise.all([
    summarizeWithGemini({
      label: 'scribe minutes',
      meetingTitle: meeting?.meeting_name,
      participants,
      entries: scribeMinutes
    }),
    summarizeWithGemini({
      label: 'livekit speech-to-text transcript',
      meetingTitle: meeting?.meeting_name,
      participants,
      entries: transcriptEntries
    })
  ]);

  return { scribeSummary, transcriptSummary };
}

module.exports = { generateDualMeetingSummaries };