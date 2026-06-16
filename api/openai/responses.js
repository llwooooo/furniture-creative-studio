function getOpenAIApiKey() {
  return process.env.OPENAI_API_KEY;
}

function getOpenAITextModel() {
  return process.env.OPENAI_TEXT_MODEL || 'gpt-4.1-mini';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    res.status(500).json({ error: 'Missing OPENAI_API_KEY environment variable.' });
    return;
  }

  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const openAIResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: payload?.model || getOpenAITextModel(),
        input: payload?.input,
      }),
    });

    const responseText = await openAIResponse.text();
    res.status(openAIResponse.status);
    res.setHeader('Content-Type', openAIResponse.headers.get('content-type') || 'application/json');
    res.send(responseText);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'OpenAI request failed.' });
  }
}
