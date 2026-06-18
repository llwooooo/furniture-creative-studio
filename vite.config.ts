import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function readBody(req: import('node:http').IncomingMessage) {
  return new Promise<string>((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function getOpenAIApiKey(env: Record<string, string>) {
  return env.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
}

function getOpenAITextModel(env: Record<string, string>) {
  return env.OPENAI_TEXT_MODEL || process.env.OPENAI_TEXT_MODEL || 'gpt-4.1-mini';
}

function getOpenAIImageModel(env: Record<string, string>) {
  return env.OPENAI_IMAGE_MODEL || process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
}

function dataUrlToBlob(dataUrl: string) {
  const [header, data] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mimeType = mimeMatch?.[1] || 'image/png';
  const bytes = Buffer.from(data, 'base64');
  return new Blob([bytes], { type: mimeType });
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      {
        name: 'openai-api-proxy',
        configureServer(server) {
          server.middlewares.use('/api/openai/responses', async (req, res) => {
            if (req.method !== 'POST') {
              res.statusCode = 405;
              res.end(JSON.stringify({ error: 'Method not allowed' }));
              return;
            }

            const apiKey = getOpenAIApiKey(env);
            if (!apiKey) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Missing OPENAI_API_KEY environment variable.' }));
              return;
            }

            try {
              const body = await readBody(req);
              const payload = JSON.parse(body) as Record<string, unknown>;
              const openAIResponse = await fetch('https://api.openai.com/v1/responses', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${apiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  model: payload.model || getOpenAITextModel(env),
                  input: payload.input,
                }),
              });

              const responseText = await openAIResponse.text();
              res.statusCode = openAIResponse.status;
              res.setHeader('Content-Type', openAIResponse.headers.get('content-type') || 'application/json');
              res.end(responseText);
            } catch (error) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'OpenAI request failed.' }));
            }
          });

          server.middlewares.use('/api/openai/images', async (req, res) => {
            if (req.method !== 'POST') {
              res.statusCode = 405;
              res.end(JSON.stringify({ error: 'Method not allowed' }));
              return;
            }

            const apiKey = getOpenAIApiKey(env);
            if (!apiKey) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Missing OPENAI_API_KEY environment variable.' }));
              return;
            }

            try {
              const body = await readBody(req);
              const payload = JSON.parse(body) as { prompt?: string; images?: string[]; size?: string; quality?: string; background?: string };
              const model = getOpenAIImageModel(env);
              const prompt = payload.prompt || '';
              const images = Array.isArray(payload.images) ? payload.images.filter(Boolean) : [];
              const size = payload.size || '1024x1024';

              let openAIResponse: Response;
              if (images.length) {
                const form = new FormData();
                form.set('model', model);
                form.set('prompt', prompt);
                form.set('size', size);
                form.set('quality', payload.quality || 'high');
                if (payload.background && payload.background !== 'transparent') form.set('background', payload.background);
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
                    quality: payload.quality || 'high',
                    ...(payload.background ? { background: payload.background } : {}),
                    n: 1,
                    output_format: 'png',
                  }),
                });
              }

              const responseText = await openAIResponse.text();
              res.statusCode = openAIResponse.status;
              res.setHeader('Content-Type', openAIResponse.headers.get('content-type') || 'application/json');
              res.end(responseText);
            } catch (error) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'OpenAI image request failed.' }));
            }
          });
        },
      },
    ],
  };
});
