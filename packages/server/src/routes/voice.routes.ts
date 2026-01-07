/**
 * Voice Routes
 *
 * Speech-to-text and text-to-speech endpoints.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { transcribeAudio, synthesizeSpeech } from '../services/ai/openai.service.js';
import { ValidationError } from '../middleware/error.middleware.js';
import { logger } from '../utils/logger.js';

/**
 * Voice synthesis options schema
 */
const SynthesizeRequestSchema = z.object({
  text: z.string().min(1).max(4096),
  voice: z.enum(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']).default('alloy'),
  model: z.enum(['tts-1', 'tts-1-hd']).default('tts-1'),
  speed: z.number().min(0.25).max(4.0).default(1.0),
  format: z.enum(['mp3', 'opus', 'aac', 'flac']).default('mp3'),
});

/**
 * Transcription options schema
 */
const TranscribeOptionsSchema = z.object({
  language: z.string().optional(),
  prompt: z.string().optional(),
});

/**
 * Register voice routes
 */
export async function registerVoiceRoutes(app: FastifyInstance): Promise<void> {
  /**
   * Transcribe audio to text
   */
  app.post('/voice/transcribe', async (request: FastifyRequest, reply: FastifyReply) => {
    // Get multipart data
    const data = await request.file();

    if (!data) {
      throw new ValidationError('No audio file provided');
    }

    // Validate file type
    const allowedMimeTypes = [
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/webm',
      'audio/mp4',
      'audio/m4a',
      'audio/ogg',
      'audio/flac',
    ];

    if (!allowedMimeTypes.includes(data.mimetype)) {
      throw new ValidationError(
        `Invalid audio format. Allowed: ${allowedMimeTypes.join(', ')}`
      );
    }

    // Parse options from fields (Fastify multipart fields have a 'value' property)
    const languageField = data.fields?.language as { value?: string } | undefined;
    const promptField = data.fields?.prompt as { value?: string } | undefined;

    // Force English by default to prevent Whisper from incorrectly detecting Arabic
    // When Whisper detects wrong language, it outputs text in that language (not what was spoken)
    // User can override by passing language parameter (e.g., 'ar' for Arabic)
    const options = TranscribeOptionsSchema.parse({
      language: languageField?.value || 'en',
      prompt: promptField?.value,
    });

    logger.info({ language: options.language, hasPrompt: !!options.prompt }, 'Transcription request received');

    // Convert stream to buffer
    const chunks: Buffer[] = [];
    for await (const chunk of data.file) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    // Create a File-like object
    const file = new File([buffer], data.filename, { type: data.mimetype });

    // Transcribe - returns { text, language }
    const result = await transcribeAudio(file, {
      language: options.language,
      prompt: options.prompt,
    });

    logger.info({
      filename: data.filename,
      size: buffer.length,
      requestedLanguage: options.language,
      detectedLanguage: result.language,
    }, 'Audio transcription complete');

    return reply.send({
      text: result.text,
      language: result.language,
      duration: null,
    });
  });

  /**
   * Synthesize text to speech
   */
  app.post('/voice/synthesize', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = SynthesizeRequestSchema.parse(request.body);

    const audioBuffer = await synthesizeSpeech(body.text, {
      model: body.model,
      voice: body.voice,
      speed: body.speed,
      responseFormat: body.format,
    });

    // Set content type based on format
    const contentTypes: Record<string, string> = {
      mp3: 'audio/mpeg',
      opus: 'audio/opus',
      aac: 'audio/aac',
      flac: 'audio/flac',
    };

    logger.info({
      textLength: body.text.length,
      voice: body.voice,
      format: body.format,
    }, 'Speech synthesized');

    return reply
      .header('Content-Type', contentTypes[body.format])
      .header('Content-Disposition', `attachment; filename="speech.${body.format}"`)
      .send(audioBuffer);
  });

  /**
   * Get available voices
   */
  app.get('/voice/voices', async (_request: FastifyRequest, reply: FastifyReply) => {
    const voices = [
      {
        id: 'alloy',
        name: 'Alloy',
        description: 'Neutral and balanced',
        preview: null,
      },
      {
        id: 'echo',
        name: 'Echo',
        description: 'Warm and engaging',
        preview: null,
      },
      {
        id: 'fable',
        name: 'Fable',
        description: 'Expressive and dramatic',
        preview: null,
      },
      {
        id: 'onyx',
        name: 'Onyx',
        description: 'Deep and authoritative',
        preview: null,
      },
      {
        id: 'nova',
        name: 'Nova',
        description: 'Friendly and upbeat',
        preview: null,
      },
      {
        id: 'shimmer',
        name: 'Shimmer',
        description: 'Clear and professional',
        preview: null,
      },
    ];

    return reply.send({ voices });
  });

  /**
   * Get voice synthesis settings
   */
  app.get('/voice/settings', async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({
      models: [
        { id: 'tts-1', name: 'Standard', description: 'Fast, good quality' },
        { id: 'tts-1-hd', name: 'HD', description: 'Higher quality, slower' },
      ],
      formats: ['mp3', 'opus', 'aac', 'flac'],
      speedRange: { min: 0.25, max: 4.0, default: 1.0 },
      maxTextLength: 4096,
    });
  });

  logger.info('Voice routes registered');
}

export default registerVoiceRoutes;
