/** The real Gemini, or null when there is no key: then people type the numbers instead. */
export async function loadGemini(env = process.env) {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const callsPerMinute = Number(env.GEMINI_CALLS_PER_MINUTE);
  return (await import('./bill-photo/gemini.js')).createGemini({
    apiKey, ...(Number.isInteger(callsPerMinute) && callsPerMinute > 0 && { callsPerMinute }),
  });
}
