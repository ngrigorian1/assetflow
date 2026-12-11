// Talks to OpenAI. The key is a Supabase secret and never leaves the server.
export async function askOpenAI(body: Record<string, unknown>): Promise<unknown> {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('AI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    // Web searches are the slow ones.
    signal: AbortSignal.timeout(body.tools ? 85_000 : 28_000),
  });
  if (!response.ok) {
    // OpenAI's error code only ("invalid_api_key"): never what was sent.
    const failure = await response.json().catch(() => null);
    throw { code: `openai_${response.status}_${failure?.error?.code ?? 'unknown'}` };
  }
  return response.json();
}
