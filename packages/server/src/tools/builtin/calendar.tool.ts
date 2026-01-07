/**
 * Calendar Tool
 *
 * Manages calendar events and reminders with CRUD operations.
 */

import { z } from 'zod';
import type { ToolContext, ToolCategory } from '@ash/shared';
import { BaseTool } from '../base/tool.base.js';
import type { ToolResult } from '../base/tool.base.js';

/**
 * Calendar event
 */
export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  location?: string;
  isAllDay: boolean;
  recurrence?: {
    frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
    interval: number;
    endDate?: string;
  };
  reminders: {
    type: 'notification' | 'email';
    minutesBefore: number;
  }[];
  attendees?: {
    email: string;
    name?: string;
    status: 'pending' | 'accepted' | 'declined' | 'tentative';
  }[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Calendar operation output
 */
export interface CalendarOutput {
  action: 'create' | 'read' | 'update' | 'delete' | 'list';
  success: boolean;
  event?: CalendarEvent;
  events?: CalendarEvent[];
  message: string;
}

// In-memory storage for demo (replace with actual calendar integration)
const eventStore: Map<string, CalendarEvent> = new Map();

/**
 * Calendar Tool
 *
 * Create, read, update, and delete calendar events and reminders.
 */
export class CalendarTool extends BaseTool<
  {
    action: z.ZodEnum<['create', 'read', 'update', 'delete', 'list']>;
    eventId: z.ZodOptional<z.ZodString>;
    title: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    startTime: z.ZodOptional<z.ZodString>;
    endTime: z.ZodOptional<z.ZodString>;
    location: z.ZodOptional<z.ZodString>;
    isAllDay: z.ZodOptional<z.ZodBoolean>;
    recurrence: z.ZodOptional<
      z.ZodObject<{
        frequency: z.ZodEnum<['daily', 'weekly', 'monthly', 'yearly']>;
        interval: z.ZodNumber;
        endDate: z.ZodOptional<z.ZodString>;
      }>
    >;
    reminders: z.ZodOptional<
      z.ZodArray<
        z.ZodObject<{
          type: z.ZodEnum<['notification', 'email']>;
          minutesBefore: z.ZodNumber;
        }>
      >
    >;
    dateRange: z.ZodOptional<
      z.ZodObject<{
        start: z.ZodString;
        end: z.ZodString;
      }>
    >;
  },
  CalendarOutput
> {
  readonly name = 'calendar';
  readonly displayName = 'Calendar';
  readonly description =
    'Manage calendar events and reminders. Create, read, update, delete, and list events.';
  readonly category: ToolCategory = 'productivity';
  readonly version = '1.0.0';

  readonly parameters = z.object({
    action: z
      .enum(['create', 'read', 'update', 'delete', 'list'])
      .describe('The action to perform'),
    eventId: z.string().uuid().optional().describe('Event ID for read/update/delete'),
    title: z.string().min(1).max(200).optional().describe('Event title'),
    description: z.string().max(2000).optional().describe('Event description'),
    startTime: z
      .string()
      .datetime()
      .optional()
      .describe('Start time in ISO 8601 format'),
    endTime: z
      .string()
      .datetime()
      .optional()
      .describe('End time in ISO 8601 format'),
    location: z.string().max(500).optional().describe('Event location'),
    isAllDay: z.boolean().optional().describe('Whether this is an all-day event'),
    recurrence: z
      .object({
        frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
        interval: z.number().int().min(1).max(365),
        endDate: z.string().datetime().optional(),
      })
      .optional()
      .describe('Recurrence rule'),
    reminders: z
      .array(
        z.object({
          type: z.enum(['notification', 'email']),
          minutesBefore: z.number().int().min(0).max(40320), // Max 4 weeks
        })
      )
      .optional()
      .describe('Event reminders'),
    dateRange: z
      .object({
        start: z.string().datetime(),
        end: z.string().datetime(),
      })
      .optional()
      .describe('Date range for listing events'),
  });

  readonly permissions = {
    requiresNetwork: false,
    requiresFileSystem: true,
    requiresUserApproval: false,
    scopes: ['calendar:read', 'calendar:write'],
  };

  readonly examples = [
    {
      description: 'Create a meeting',
      input: {
        action: 'create',
        title: 'Team Standup',
        startTime: '2024-03-15T09:00:00Z',
        endTime: '2024-03-15T09:30:00Z',
        location: 'Conference Room A',
        reminders: [{ type: 'notification', minutesBefore: 15 }],
      },
      output: {
        action: 'create',
        success: true,
        message: 'Event created successfully',
      },
    },
    {
      description: 'List events for a date range',
      input: {
        action: 'list',
        dateRange: {
          start: '2024-03-01T00:00:00Z',
          end: '2024-03-31T23:59:59Z',
        },
      },
      output: {
        action: 'list',
        success: true,
        events: [],
        message: 'Found 0 events',
      },
    },
  ];

  readonly tags = ['calendar', 'events', 'reminders', 'scheduling', 'productivity'];

  async execute(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<CalendarOutput>> {
    const { action } = input;

    try {
      switch (action) {
        case 'create':
          return this.createEvent(input, context);
        case 'read':
          return this.readEvent(input);
        case 'update':
          return this.updateEvent(input, context);
        case 'delete':
          return this.deleteEvent(input);
        case 'list':
          return this.listEvents(input);
        default:
          return this.error('INVALID_ACTION', `Unknown action: ${action}`);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error occurred';
      return this.error('CALENDAR_ERROR', `Calendar operation failed: ${errorMessage}`);
    }
  }

  /**
   * Create a new event
   */
  private async createEvent(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<CalendarOutput>> {
    const { title, description, startTime, endTime, location, isAllDay, recurrence, reminders } =
      input;

    if (!title || !startTime) {
      return this.error('MISSING_FIELDS', 'Title and startTime are required for creating an event');
    }

    const eventId = crypto.randomUUID();
    const now = new Date().toISOString();

    const event: CalendarEvent = {
      id: eventId,
      title,
      description,
      startTime,
      endTime: endTime || new Date(new Date(startTime).getTime() + 3600000).toISOString(),
      location,
      isAllDay: isAllDay || false,
      recurrence,
      reminders: reminders || [],
      createdAt: now,
      updatedAt: now,
    };

    eventStore.set(eventId, event);

    return this.success(
      {
        action: 'create',
        success: true,
        event,
        message: `Event "${title}" created successfully`,
      },
      {
        type: 'markdown',
        title: 'Event Created',
        content: this.formatEventMarkdown(event),
      }
    );
  }

  /**
   * Read an event by ID
   */
  private async readEvent(
    input: z.infer<typeof this.parameters>
  ): Promise<ToolResult<CalendarOutput>> {
    const { eventId } = input;

    if (!eventId) {
      return this.error('MISSING_FIELDS', 'eventId is required for reading an event');
    }

    const event = eventStore.get(eventId);

    if (!event) {
      return this.error('NOT_FOUND', `Event with ID ${eventId} not found`);
    }

    return this.success(
      {
        action: 'read',
        success: true,
        event,
        message: `Retrieved event "${event.title}"`,
      },
      {
        type: 'markdown',
        title: event.title,
        content: this.formatEventMarkdown(event),
      }
    );
  }

  /**
   * Update an existing event
   */
  private async updateEvent(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<CalendarOutput>> {
    const { eventId, title, description, startTime, endTime, location, isAllDay, recurrence, reminders } =
      input;

    if (!eventId) {
      return this.error('MISSING_FIELDS', 'eventId is required for updating an event');
    }

    const existingEvent = eventStore.get(eventId);

    if (!existingEvent) {
      return this.error('NOT_FOUND', `Event with ID ${eventId} not found`);
    }

    const updatedEvent: CalendarEvent = {
      ...existingEvent,
      title: title ?? existingEvent.title,
      description: description ?? existingEvent.description,
      startTime: startTime ?? existingEvent.startTime,
      endTime: endTime ?? existingEvent.endTime,
      location: location ?? existingEvent.location,
      isAllDay: isAllDay ?? existingEvent.isAllDay,
      recurrence: recurrence ?? existingEvent.recurrence,
      reminders: reminders ?? existingEvent.reminders,
      updatedAt: new Date().toISOString(),
    };

    eventStore.set(eventId, updatedEvent);

    return this.success(
      {
        action: 'update',
        success: true,
        event: updatedEvent,
        message: `Event "${updatedEvent.title}" updated successfully`,
      },
      {
        type: 'markdown',
        title: 'Event Updated',
        content: this.formatEventMarkdown(updatedEvent),
      }
    );
  }

  /**
   * Delete an event
   */
  private async deleteEvent(
    input: z.infer<typeof this.parameters>
  ): Promise<ToolResult<CalendarOutput>> {
    const { eventId } = input;

    if (!eventId) {
      return this.error('MISSING_FIELDS', 'eventId is required for deleting an event');
    }

    const event = eventStore.get(eventId);

    if (!event) {
      return this.error('NOT_FOUND', `Event with ID ${eventId} not found`);
    }

    eventStore.delete(eventId);

    return this.success(
      {
        action: 'delete',
        success: true,
        message: `Event "${event.title}" deleted successfully`,
      },
      {
        type: 'text',
        title: 'Event Deleted',
        content: `Successfully deleted event "${event.title}"`,
      }
    );
  }

  /**
   * List events in a date range
   */
  private async listEvents(
    input: z.infer<typeof this.parameters>
  ): Promise<ToolResult<CalendarOutput>> {
    const { dateRange } = input;

    let events = Array.from(eventStore.values());

    // Filter by date range if provided
    if (dateRange) {
      const startDate = new Date(dateRange.start);
      const endDate = new Date(dateRange.end);

      events = events.filter((event) => {
        const eventStart = new Date(event.startTime);
        return eventStart >= startDate && eventStart <= endDate;
      });
    }

    // Sort by start time
    events.sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    );

    return this.success(
      {
        action: 'list',
        success: true,
        events,
        message: `Found ${events.length} event(s)`,
      },
      {
        type: 'markdown',
        title: 'Calendar Events',
        content: this.formatEventsListMarkdown(events),
      }
    );
  }

  /**
   * Format a single event as markdown
   */
  private formatEventMarkdown(event: CalendarEvent): string {
    const startDate = new Date(event.startTime);
    const endDate = new Date(event.endTime);

    let markdown = `## ${event.title}\n\n`;

    if (event.isAllDay) {
      markdown += `**Date:** ${startDate.toLocaleDateString()} (All Day)\n`;
    } else {
      markdown += `**Start:** ${startDate.toLocaleString()}\n`;
      markdown += `**End:** ${endDate.toLocaleString()}\n`;
    }

    if (event.location) {
      markdown += `**Location:** ${event.location}\n`;
    }

    if (event.description) {
      markdown += `\n${event.description}\n`;
    }

    if (event.recurrence) {
      markdown += `\n**Repeats:** Every ${event.recurrence.interval} ${event.recurrence.frequency}`;
      if (event.recurrence.endDate) {
        markdown += ` until ${new Date(event.recurrence.endDate).toLocaleDateString()}`;
      }
      markdown += '\n';
    }

    if (event.reminders.length > 0) {
      markdown += '\n**Reminders:**\n';
      for (const reminder of event.reminders) {
        markdown += `- ${reminder.type}: ${reminder.minutesBefore} minutes before\n`;
      }
    }

    return markdown;
  }

  /**
   * Format events list as markdown
   */
  private formatEventsListMarkdown(events: CalendarEvent[]): string {
    if (events.length === 0) {
      return 'No events found.';
    }

    let markdown = `## Calendar (${events.length} events)\n\n`;

    for (const event of events) {
      const startDate = new Date(event.startTime);
      const time = event.isAllDay
        ? 'All Day'
        : startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      markdown += `### ${startDate.toLocaleDateString()} - ${event.title}\n`;
      markdown += `**Time:** ${time}`;
      if (event.location) {
        markdown += ` | **Location:** ${event.location}`;
      }
      markdown += '\n\n';
    }

    return markdown;
  }
}

export default CalendarTool;
