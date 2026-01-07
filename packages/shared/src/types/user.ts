import { z } from 'zod';

/**
 * Personality trait scores ranging from 0-100
 */
export const PersonalityTraitsSchema = z.object({
  openness: z.number().min(0).max(100).describe('Openness to experience'),
  conscientiousness: z.number().min(0).max(100).describe('Conscientiousness and organization'),
  extraversion: z.number().min(0).max(100).describe('Extraversion vs introversion'),
  agreeableness: z.number().min(0).max(100).describe('Agreeableness and cooperation'),
  neuroticism: z.number().min(0).max(100).describe('Emotional stability'),
});

export type PersonalityTraits = z.infer<typeof PersonalityTraitsSchema>;

/**
 * Communication style preferences
 */
export const CommunicationStyleSchema = z.object({
  formality: z.enum(['casual', 'balanced', 'formal']).describe('Preferred level of formality'),
  verbosity: z.enum(['concise', 'balanced', 'detailed']).describe('Preferred response length'),
  technicalLevel: z.enum(['beginner', 'intermediate', 'advanced', 'expert']).describe('Technical expertise level'),
  humorPreference: z.enum(['none', 'light', 'moderate', 'frequent']).describe('Preference for humor'),
  emotionalTone: z.enum(['neutral', 'warm', 'empathetic', 'enthusiastic']).describe('Emotional tone preference'),
});

export type CommunicationStyle = z.infer<typeof CommunicationStyleSchema>;

/**
 * User interests and topics
 */
export const InterestSchema = z.object({
  topic: z.string().describe('The topic or area of interest'),
  weight: z.number().min(0).max(1).describe('Importance weight from 0 to 1'),
  lastMentioned: z.string().datetime().optional().describe('Last time this interest was mentioned'),
});

export type Interest = z.infer<typeof InterestSchema>;

/**
 * Complete personality profile for a user
 */
export const PersonalityProfileSchema = z.object({
  id: z.string().uuid().describe('Unique identifier for the profile'),
  userId: z.string().uuid().describe('Associated user ID'),
  traits: PersonalityTraitsSchema.describe('Big Five personality traits'),
  communicationStyle: CommunicationStyleSchema.describe('Communication preferences'),
  interests: z.array(InterestSchema).describe('User interests and topics'),
  values: z.array(z.string()).describe('Core values identified from conversations'),
  goals: z.array(z.string()).describe('User goals and aspirations'),
  learningStyle: z.enum(['visual', 'auditory', 'reading', 'kinesthetic']).optional().describe('Preferred learning style'),
  timezone: z.string().optional().describe('User timezone'),
  language: z.string().default('en').describe('Preferred language'),
  createdAt: z.string().datetime().describe('Profile creation timestamp'),
  updatedAt: z.string().datetime().describe('Last update timestamp'),
  confidence: z.number().min(0).max(1).describe('Confidence score for the profile accuracy'),
});

export type PersonalityProfile = z.infer<typeof PersonalityProfileSchema>;

/**
 * User preferences for system behavior
 */
export const UserPreferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).default('system'),
  notifications: z.boolean().default(true),
  soundEnabled: z.boolean().default(true),
  autoSaveConversations: z.boolean().default(true),
  memoryEnabled: z.boolean().default(true),
  dataRetentionDays: z.number().min(1).max(365).default(90),
  privacyMode: z.boolean().default(false).describe('Enhanced privacy mode'),
});

export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

/**
 * User account status
 */
export const UserStatusSchema = z.enum([
  'active',
  'inactive',
  'suspended',
  'pending_verification',
]);

export type UserStatus = z.infer<typeof UserStatusSchema>;

/**
 * Complete user entity
 */
export const UserSchema = z.object({
  id: z.string().uuid().describe('Unique user identifier'),
  email: z.string().email().optional().describe('User email address'),
  displayName: z.string().min(1).max(100).describe('Display name'),
  avatarUrl: z.string().url().optional().describe('Avatar image URL'),
  status: UserStatusSchema.default('active'),
  preferences: UserPreferencesSchema.default({}),
  personalityProfile: PersonalityProfileSchema.optional().describe('AI-generated personality profile'),
  metadata: z.record(z.unknown()).optional().describe('Additional metadata'),
  createdAt: z.string().datetime().describe('Account creation timestamp'),
  updatedAt: z.string().datetime().describe('Last update timestamp'),
  lastActiveAt: z.string().datetime().optional().describe('Last activity timestamp'),
});

export type User = z.infer<typeof UserSchema>;

/**
 * User creation input
 */
export const CreateUserInputSchema = UserSchema.pick({
  email: true,
  displayName: true,
  avatarUrl: true,
}).extend({
  preferences: UserPreferencesSchema.partial().optional(),
});

export type CreateUserInput = z.infer<typeof CreateUserInputSchema>;

/**
 * User update input
 */
export const UpdateUserInputSchema = UserSchema.pick({
  displayName: true,
  avatarUrl: true,
  status: true,
}).partial().extend({
  preferences: UserPreferencesSchema.partial().optional(),
});

export type UpdateUserInput = z.infer<typeof UpdateUserInputSchema>;
