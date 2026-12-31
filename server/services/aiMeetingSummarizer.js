const SUMMARY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    overview: { type: 'STRING' },
    keyPoints: { type: 'ARRAY', items: { type: 'STRING' } },
    decisions: { type: 'ARRAY', items: { type: 'STRING' } },
    actionItems: { type: 'ARRAY', items: { type: 'STRING' } }
  },
  required: ['overview', 'keyPoints', 'decisions', 'actionItems']
};

function buildFallbackSummary(label, lines) {
  if (!lines.length) {
    return {
      overview: `No ${label} points were recorded for this meeting.`,
      keyPoints: [],
      decisions: [],
      actionItems: [],
      generatedAt: new Date(),
      model: 'fallback-extractive'
    };
  }

  return {
    overview: `Summary of ${lines.length} ${label} point(s): ${lines.slice(0, 2).join(' ')}`,
    keyPoints: lines.slice(0, 8),
    decisions: [],
    actionItems: [],
    generatedAt: new Date(),
    model: 'fallback-extractive'
  };
}

async function summarizeWithGemini({ label, meetingTitle, entries }) {
  const cleanedLines = (entries || [])
    .map((e) => {
      const text = String(e?.content || e?.text || '').trim();
      if (!text) return '';
      const speaker = e?.speakerName ? `${e.speakerName}: ` : '';
      return `${speaker}${text}`;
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
  const prompt = [
    `Meeting Title: ${meetingTitle || 'Meeting'}`,
    `Source Type: ${label}`,
    'Summarize the following entries into a concise executive overview, key points, decisions, and action items.',
    'Entries:',
    cleanedLines.map((line, idx) => `${idx + 1}. ${line}`).join('\n')
  ].join('\n');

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
            temperature: 0.2
          }
        })
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini API returned ${res.status}`);
    }

    const payload = await res.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);

    return {
      overview: String(parsed.overview || '').trim(),
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String) : [],
      decisions: Array.isArray(parsed.decisions) ? parsed.decisions.map(String) : [],
      actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems.map(String) : [],
      generatedAt: new Date(),
      model
    };
  } catch (err) {
    console.error(`[AI Summarizer] ${label} fallback:`, err.message);
    return buildFallbackSummary(label, cleanedLines);
  }
}

async function generateDualMeetingSummaries({ meeting, scribeMinutes = [], transcriptEntries = [] }) {
  const [scribeSummary, transcriptSummary] = await Promise.all([
    summarizeWithGemini({
      label: 'scribe minutes',
      meetingTitle: meeting?.meeting_name,
      entries: scribeMinutes
    }),
    summarizeWithGemini({
      label: 'livekit speech-to-text transcript',
      meetingTitle: meeting?.meeting_name,
      entries: transcriptEntries
    })
  ]);

  return { scribeSummary, transcriptSummary };
}

module.exports = { generateDualMeetingSummaries };