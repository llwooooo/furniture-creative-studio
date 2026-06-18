function getOpenAIApiKey() {
  return process.env.OPENAI_API_KEY;
}

function getOpenAIImageModel() {
  return process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
}

function dataUrlToBlob(dataUrl) {
  const [header, data] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mimeType = mimeMatch?.[1] || 'image/png';
  const bytes = Buffer.from(data, 'base64');
  return new Blob([bytes], { type: mimeType });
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
    const model = getOpenAIImageModel();
    const prompt = payload?.prompt || '';
    const images = Array.isArray(payload?.images) ? payload.images.filter(Boolean) : [];
    const size = payload?.size || '1024x1024';

    let openAIResponse;
    if (images.length) {
      const form = new FormData();
      form.set('model', model);
      form.set('prompt', prompt);
      form.set('size', size);
      form.set('quality', payload?.quality || 'high');
      if (payload?.background && payload.background !== 'transparent') form.set('background', payload.background);
      form.set('output_format', 'png');
      images.slice(0, 4).forEach((image, index) => {
        form.append('image[]', dataUrlToBlob(image), `reference-${index + 1}.png`);
      });

      openAIResponse = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: form,
      });
    } else {
      openAIResponse = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          prompt,
          size,
          quality: payload?.quality || 'high',
          ...(payload?.background ? { background: payload.background } : {}),
          n: 1,
          output_format: 'png',
        }),
      });
    }

    const responseText = await openAIResponse.text();
    res.status(openAIResponse.status);
    res.setHeader('Content-Type', openAIResponse.headers.get('content-type') || 'application/json');
    res.send(responseText);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'OpenAI image request failed.' });
  }
}
