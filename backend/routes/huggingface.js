import { Router } from 'express';
import { authenticate } from './auth.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';

const router = Router();

const HF_API_URL = 'https://router.huggingface.co/v1/chat/completions';
const HF_API_KEY = process.env.HUGGINGFACE_API_KEY;

// Proxy HuggingFace requests — keeps the API key server-side only
router.post('/chat', authenticate, validateBody(schemas.hfChat), async (req, res) => {
  try {
    const { model, messages, temperature, max_tokens, systemPrompt } = req.body;
    if (!model || !messages) {
      return res.status(400).json({ error: 'model and messages are required' });
    }

    const apiKey = HF_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: 'HuggingFace API key not configured on server' });
    }

    const fullMessages = systemPrompt
      ? [{ role: 'system', content: systemPrompt }, ...messages]
      : messages;

    const response = await fetch(HF_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: fullMessages,
        temperature: temperature || 0.7,
        max_tokens: max_tokens || 1024,
        stream: false,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `HuggingFace API error: ${response.status}`);
    }

    const data = await response.json();
    res.json({ content: data.choices?.[0]?.message?.content || '' });
  } catch (err) {
    console.error('HuggingFace proxy error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
