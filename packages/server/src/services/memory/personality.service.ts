/**
 * Personality Service
 *
 * Manages personality profiles for ASH users. Analyzes conversations
 * to learn user communication styles, preferences, and traits over time.
 */

import { v4 as uuidv4 } from 'uuid';
import { createChatCompletion } from '../ai/openai.service.js';
import { logger } from '../../utils/logger.js';
import type {
  PersonalityProfile,
  PersonalityTraits,
  CommunicationStyle,
  Interest,
  Message,
} from '@ash/shared';

/**
 * Personality profile updates
 */
export interface PersonalityProfileUpdates {
  traits?: Partial<PersonalityTraits>;
  communicationStyle?: Partial<CommunicationStyle>;
  interests?: Interest[];
  values?: string[];
  goals?: string[];
  learningStyle?: 'visual' | 'auditory' | 'reading' | 'kinesthetic';
  timezone?: string;
  language?: string;
}

/**
 * Conversation analysis result
 */
export interface ConversationAnalysis {
  traits: Partial<PersonalityTraits>;
  communicationStyle: Partial<CommunicationStyle>;
  interests: Interest[];
  values: string[];
  sentiment: 'positive' | 'neutral' | 'negative';
  topics: string[];
  confidence: number;
}

/**
 * Learning observation from interaction
 */
export interface LearningObservation {
  type: 'trait' | 'style' | 'interest' | 'value' | 'goal';
  observation: string;
  confidence: number;
  source: {
    messageId?: string;
    timestamp: string;
  };
}

/**
 * In-memory storage for profiles (replace with database in production)
 */
const profileStore = new Map<string, PersonalityProfile>();

/**
 * Default personality traits
 */
const defaultTraits: PersonalityTraits = {
  openness: 50,
  conscientiousness: 50,
  extraversion: 50,
  agreeableness: 50,
  neuroticism: 50,
};

/**
 * Default communication style
 */
const defaultCommunicationStyle: CommunicationStyle = {
  formality: 'balanced',
  verbosity: 'balanced',
  technicalLevel: 'intermediate',
  humorPreference: 'light',
  emotionalTone: 'warm',
};

/**
 * Get or create a personality profile for a user
 */
export async function getProfile(userId: string): Promise<PersonalityProfile> {
  const profileLogger = logger.child({ service: 'personality', operation: 'getProfile' });

  try {
    let profile = profileStore.get(userId);

    if (!profile) {
      // Create new profile with defaults
      const now = new Date().toISOString();
      profile = {
        id: uuidv4(),
        userId,
        traits: { ...defaultTraits },
        communicationStyle: { ...defaultCommunicationStyle },
        interests: [],
        values: [],
        goals: [],
        language: 'en',
        createdAt: now,
        updatedAt: now,
        confidence: 0.1, // Low confidence for new profiles
      };

      profileStore.set(userId, profile);
      profileLogger.info({ userId }, 'Created new personality profile');
    }

    return profile;
  } catch (error) {
    profileLogger.error({ error, userId }, 'Failed to get personality profile');
    throw error;
  }
}

/**
 * Update a personality profile
 */
export async function updateProfile(
  userId: string,
  updates: PersonalityProfileUpdates
): Promise<PersonalityProfile> {
  const profileLogger = logger.child({ service: 'personality', operation: 'updateProfile' });

  try {
    const profile = await getProfile(userId);
    const now = new Date().toISOString();

    // Merge traits
    if (updates.traits) {
      profile.traits = {
        ...profile.traits,
        ...updates.traits,
      };
    }

    // Merge communication style
    if (updates.communicationStyle) {
      profile.communicationStyle = {
        ...profile.communicationStyle,
        ...updates.communicationStyle,
      };
    }

    // Update interests (merge with existing)
    if (updates.interests) {
      const existingInterests = new Map(profile.interests.map((i) => [i.topic, i]));
      for (const interest of updates.interests) {
        const existing = existingInterests.get(interest.topic);
        if (existing) {
          // Adjust weight with exponential moving average
          existing.weight = existing.weight * 0.7 + interest.weight * 0.3;
          existing.lastMentioned = interest.lastMentioned ?? now;
        } else {
          existingInterests.set(interest.topic, interest);
        }
      }
      profile.interests = Array.from(existingInterests.values())
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 50); // Keep top 50 interests
    }

    // Update values (deduplicate)
    if (updates.values) {
      const allValues = new Set([...profile.values, ...updates.values]);
      profile.values = Array.from(allValues).slice(0, 20);
    }

    // Update goals (deduplicate)
    if (updates.goals) {
      const allGoals = new Set([...profile.goals, ...updates.goals]);
      profile.goals = Array.from(allGoals).slice(0, 20);
    }

    // Update other fields
    if (updates.learningStyle) {
      profile.learningStyle = updates.learningStyle;
    }
    if (updates.timezone) {
      profile.timezone = updates.timezone;
    }
    if (updates.language) {
      profile.language = updates.language;
    }

    profile.updatedAt = now;

    // Increase confidence slightly with each update
    profile.confidence = Math.min(1.0, profile.confidence + 0.02);

    profileStore.set(userId, profile);

    profileLogger.info({ userId, confidence: profile.confidence }, 'Personality profile updated');

    return profile;
  } catch (error) {
    profileLogger.error({ error, userId }, 'Failed to update personality profile');
    throw error;
  }
}

/**
 * Analyze a conversation for personality insights
 */
export async function analyzeConversation(
  userId: string,
  messages: Message[]
): Promise<ConversationAnalysis> {
  const profileLogger = logger.child({ service: 'personality', operation: 'analyzeConversation' });

  try {
    if (messages.length === 0) {
      return {
        traits: {},
        communicationStyle: {},
        interests: [],
        values: [],
        sentiment: 'neutral',
        topics: [],
        confidence: 0,
      };
    }

    // Extract only user messages for personality analysis
    const userMessages = messages.filter((m) => m.role === 'user');
    if (userMessages.length === 0) {
      return {
        traits: {},
        communicationStyle: {},
        interests: [],
        values: [],
        sentiment: 'neutral',
        topics: [],
        confidence: 0,
      };
    }

    // Format messages for analysis
    const conversationText = userMessages
      .map((m) => {
        const textContent = m.content
          .filter((c) => c.type === 'text')
          .map((c) => (c as { type: 'text'; text: string }).text)
          .join('\n');
        return textContent;
      })
      .join('\n\n');

    const analysisPrompt = `Analyze the following user messages to understand their personality and communication style.

Provide a JSON analysis with:
1. traits: Big Five personality indicators (only include if observable)
   - openness (0-100): curiosity, creativity, openness to new ideas
   - conscientiousness (0-100): organization, dependability, self-discipline
   - extraversion (0-100): sociability, assertiveness, positive emotions
   - agreeableness (0-100): cooperation, trust, helpfulness
   - neuroticism (0-100): emotional instability, anxiety, moodiness

2. communicationStyle:
   - formality: "casual" | "balanced" | "formal"
   - verbosity: "concise" | "balanced" | "detailed"
   - technicalLevel: "beginner" | "intermediate" | "advanced" | "expert"
   - humorPreference: "none" | "light" | "moderate" | "frequent"
   - emotionalTone: "neutral" | "warm" | "empathetic" | "enthusiastic"

3. interests: Array of {topic: string, weight: 0-1} based on what they discuss

4. values: Array of core values observed (e.g., "efficiency", "creativity", "helpfulness")

5. sentiment: Overall sentiment "positive" | "neutral" | "negative"

6. topics: Main topics discussed

7. confidence: How confident you are in this analysis (0-1)

User Messages:
${conversationText}

Respond with valid JSON only.`;

    const response = await createChatCompletion({
      messages: [
        {
          role: 'system',
          content: 'You are a personality analysis assistant. Analyze text to understand communication patterns and personality traits. Respond only with valid JSON.',
        },
        {
          role: 'user',
          content: analysisPrompt,
        },
      ],
      responseFormat: { type: 'json_object' },
      temperature: 0.3,
      maxTokens: 1500,
    });

    const responseContent = response.choices[0]?.message.content ?? '{}';
    let analysis: ConversationAnalysis;

    try {
      const parsed = JSON.parse(responseContent);
      analysis = {
        traits: parsed.traits ?? {},
        communicationStyle: parsed.communicationStyle ?? {},
        interests: (parsed.interests ?? []).map((i: { topic: string; weight: number }) => ({
          topic: i.topic,
          weight: Math.max(0, Math.min(1, i.weight)),
          lastMentioned: new Date().toISOString(),
        })),
        values: parsed.values ?? [],
        sentiment: parsed.sentiment ?? 'neutral',
        topics: parsed.topics ?? [],
        confidence: Math.max(0, Math.min(1, parsed.confidence ?? 0.5)),
      };
    } catch {
      profileLogger.warn('Failed to parse conversation analysis response');
      analysis = {
        traits: {},
        communicationStyle: {},
        interests: [],
        values: [],
        sentiment: 'neutral',
        topics: [],
        confidence: 0,
      };
    }

    // Apply analysis to user profile
    if (analysis.confidence > 0.3) {
      await applyAnalysisToProfile(userId, analysis);
    }

    profileLogger.debug({
      userId,
      messageCount: userMessages.length,
      confidence: analysis.confidence,
    }, 'Conversation analysis completed');

    return analysis;
  } catch (error) {
    profileLogger.error({ error, userId }, 'Failed to analyze conversation');
    throw error;
  }
}

/**
 * Learn from a single interaction (message and response)
 */
export async function learnFromInteraction(
  userId: string,
  userMessage: Message,
  assistantResponse: Message
): Promise<LearningObservation[]> {
  const profileLogger = logger.child({ service: 'personality', operation: 'learnFromInteraction' });

  try {
    const observations: LearningObservation[] = [];
    const now = new Date().toISOString();

    // Extract text content
    const userText = userMessage.content
      .filter((c) => c.type === 'text')
      .map((c) => (c as { type: 'text'; text: string }).text)
      .join('\n');

    const assistantText = assistantResponse.content
      .filter((c) => c.type === 'text')
      .map((c) => (c as { type: 'text'; text: string }).text)
      .join('\n');

    if (!userText) {
      return observations;
    }

    // Quick heuristic analysis for common patterns
    const quickObservations = extractQuickObservations(userText, userMessage.id, now);
    observations.push(...quickObservations);

    // For deeper analysis, use the full conversation analysis periodically
    // This is a lightweight version that doesn't call OpenAI every time
    const profile = await getProfile(userId);

    // Update interests based on topics (simple keyword extraction)
    const topicKeywords = extractTopicKeywords(userText);
    if (topicKeywords.length > 0) {
      const newInterests: Interest[] = topicKeywords.map((topic) => ({
        topic,
        weight: 0.3,
        lastMentioned: now,
      }));

      await updateProfile(userId, { interests: newInterests });

      for (const topic of topicKeywords) {
        observations.push({
          type: 'interest',
          observation: `User showed interest in: ${topic}`,
          confidence: 0.6,
          source: { messageId: userMessage.id, timestamp: now },
        });
      }
    }

    // Detect communication style cues
    const styleCues = detectCommunicationStyleCues(userText);
    if (Object.keys(styleCues).length > 0) {
      await updateProfile(userId, { communicationStyle: styleCues });

      for (const [key, value] of Object.entries(styleCues)) {
        observations.push({
          type: 'style',
          observation: `Communication style ${key}: ${value}`,
          confidence: 0.5,
          source: { messageId: userMessage.id, timestamp: now },
        });
      }
    }

    profileLogger.debug({
      userId,
      observationCount: observations.length,
    }, 'Learned from interaction');

    return observations;
  } catch (error) {
    profileLogger.error({ error, userId }, 'Failed to learn from interaction');
    throw error;
  }
}

/**
 * Apply conversation analysis results to user profile
 */
async function applyAnalysisToProfile(
  userId: string,
  analysis: ConversationAnalysis
): Promise<void> {
  const profile = await getProfile(userId);
  const updates: PersonalityProfileUpdates = {};

  // Apply traits with weighted averaging (existing profile gets more weight as confidence grows)
  if (Object.keys(analysis.traits).length > 0) {
    const existingWeight = profile.confidence;
    const analysisWeight = analysis.confidence * (1 - existingWeight);
    const totalWeight = existingWeight + analysisWeight;

    updates.traits = {};
    for (const [key, value] of Object.entries(analysis.traits)) {
      const traitKey = key as keyof PersonalityTraits;
      const existingValue = profile.traits[traitKey];
      const newValue = value as number;
      updates.traits[traitKey] = Math.round(
        (existingValue * existingWeight + newValue * analysisWeight) / totalWeight
      );
    }
  }

  // Apply communication style updates
  if (Object.keys(analysis.communicationStyle).length > 0) {
    updates.communicationStyle = analysis.communicationStyle;
  }

  // Apply interests
  if (analysis.interests.length > 0) {
    updates.interests = analysis.interests;
  }

  // Apply values
  if (analysis.values.length > 0) {
    updates.values = analysis.values;
  }

  await updateProfile(userId, updates);
}

/**
 * Extract quick observations from user text without AI
 */
function extractQuickObservations(
  text: string,
  messageId: string | undefined,
  timestamp: string
): LearningObservation[] {
  const observations: LearningObservation[] = [];

  // Detect formality level
  const casualIndicators = /\b(hey|hi|sup|yeah|yep|nope|gonna|wanna|gotta|lol|haha)\b/gi;
  const formalIndicators = /\b(therefore|furthermore|subsequently|regarding|concerning)\b/gi;

  const casualCount = (text.match(casualIndicators) ?? []).length;
  const formalCount = (text.match(formalIndicators) ?? []).length;

  if (casualCount > formalCount && casualCount > 2) {
    observations.push({
      type: 'style',
      observation: 'User prefers casual communication',
      confidence: 0.6,
      source: { messageId, timestamp },
    });
  } else if (formalCount > casualCount && formalCount > 1) {
    observations.push({
      type: 'style',
      observation: 'User prefers formal communication',
      confidence: 0.6,
      source: { messageId, timestamp },
    });
  }

  // Detect technical level
  const technicalTerms = /\b(API|SDK|framework|algorithm|database|server|client|async|regex|function|variable|deploy)\b/gi;
  const technicalCount = (text.match(technicalTerms) ?? []).length;

  if (technicalCount > 3) {
    observations.push({
      type: 'style',
      observation: 'User demonstrates technical expertise',
      confidence: 0.7,
      source: { messageId, timestamp },
    });
  }

  // Detect verbosity preference
  const wordCount = text.split(/\s+/).length;
  if (wordCount > 100) {
    observations.push({
      type: 'style',
      observation: 'User tends to write detailed messages',
      confidence: 0.5,
      source: { messageId, timestamp },
    });
  } else if (wordCount < 20) {
    observations.push({
      type: 'style',
      observation: 'User tends to write concise messages',
      confidence: 0.5,
      source: { messageId, timestamp },
    });
  }

  return observations;
}

/**
 * Extract topic keywords from text
 */
function extractTopicKeywords(text: string): string[] {
  const topics: string[] = [];

  // Common topic patterns
  const topicPatterns: Record<string, RegExp> = {
    programming: /\b(code|programming|software|developer|coding|app|application)\b/i,
    design: /\b(design|UI|UX|interface|layout|graphics|visual)\b/i,
    business: /\b(business|startup|company|marketing|sales|revenue)\b/i,
    health: /\b(health|fitness|exercise|diet|wellness|medical)\b/i,
    travel: /\b(travel|trip|vacation|flight|hotel|destination)\b/i,
    food: /\b(food|cooking|recipe|restaurant|meal|cuisine)\b/i,
    music: /\b(music|song|artist|album|concert|playlist)\b/i,
    gaming: /\b(game|gaming|play|player|video game|console)\b/i,
    writing: /\b(writing|write|story|book|article|blog)\b/i,
    learning: /\b(learn|learning|study|course|education|tutorial)\b/i,
  };

  for (const [topic, pattern] of Object.entries(topicPatterns)) {
    if (pattern.test(text)) {
      topics.push(topic);
    }
  }

  return topics.slice(0, 5); // Limit to top 5 topics
}

/**
 * Detect communication style cues from text
 */
function detectCommunicationStyleCues(text: string): Partial<CommunicationStyle> {
  const cues: Partial<CommunicationStyle> = {};

  // Formality detection
  const casualIndicators = /\b(hey|hi|sup|yeah|yep|nope|gonna|wanna|gotta|lol|haha|btw|idk)\b/gi;
  const formalIndicators = /\b(therefore|furthermore|subsequently|regarding|concerning|hereby|pursuant)\b/gi;

  const casualCount = (text.match(casualIndicators) ?? []).length;
  const formalCount = (text.match(formalIndicators) ?? []).length;

  if (casualCount > formalCount + 2) {
    cues.formality = 'casual';
  } else if (formalCount > casualCount + 1) {
    cues.formality = 'formal';
  }

  // Technical level detection
  const technicalTerms = /\b(API|SDK|framework|algorithm|database|server|async|regex|function|variable|deploy|backend|frontend|devops|kubernetes|docker)\b/gi;
  const technicalCount = (text.match(technicalTerms) ?? []).length;

  if (technicalCount > 5) {
    cues.technicalLevel = 'expert';
  } else if (technicalCount > 2) {
    cues.technicalLevel = 'advanced';
  }

  // Humor detection
  const humorIndicators = /\b(lol|haha|hehe|rofl|lmao|joke|funny|😂|🤣|😄)\b/gi;
  const humorCount = (text.match(humorIndicators) ?? []).length;

  if (humorCount > 2) {
    cues.humorPreference = 'frequent';
  } else if (humorCount > 0) {
    cues.humorPreference = 'light';
  }

  // Verbosity detection
  const wordCount = text.split(/\s+/).length;
  const sentenceCount = (text.match(/[.!?]+/g) ?? []).length || 1;
  const avgWordsPerSentence = wordCount / sentenceCount;

  if (avgWordsPerSentence < 10) {
    cues.verbosity = 'concise';
  } else if (avgWordsPerSentence > 25) {
    cues.verbosity = 'detailed';
  }

  return cues;
}

/**
 * Reset a user's personality profile to defaults
 */
export async function resetProfile(userId: string): Promise<PersonalityProfile> {
  const profileLogger = logger.child({ service: 'personality', operation: 'resetProfile' });

  const now = new Date().toISOString();
  const profile: PersonalityProfile = {
    id: uuidv4(),
    userId,
    traits: { ...defaultTraits },
    communicationStyle: { ...defaultCommunicationStyle },
    interests: [],
    values: [],
    goals: [],
    language: 'en',
    createdAt: now,
    updatedAt: now,
    confidence: 0.1,
  };

  profileStore.set(userId, profile);
  profileLogger.info({ userId }, 'Personality profile reset');

  return profile;
}

/**
 * Delete a user's personality profile
 */
export async function deleteProfile(userId: string): Promise<boolean> {
  const profileLogger = logger.child({ service: 'personality', operation: 'deleteProfile' });

  const existed = profileStore.has(userId);
  profileStore.delete(userId);

  if (existed) {
    profileLogger.info({ userId }, 'Personality profile deleted');
  }

  return existed;
}

export default {
  getProfile,
  updateProfile,
  analyzeConversation,
  learnFromInteraction,
  resetProfile,
  deleteProfile,
};
