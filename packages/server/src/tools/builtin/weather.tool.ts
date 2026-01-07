/**
 * Weather Tool
 *
 * Provides weather information via OpenWeatherMap API.
 */

import { z } from 'zod';
import type { ToolContext, ToolCategory } from '@ash/shared';
import { BaseTool } from '../base/tool.base.js';
import type { ToolResult } from '../base/tool.base.js';

/**
 * Weather condition
 */
export interface WeatherCondition {
  main: string;
  description: string;
  icon: string;
}

/**
 * Current weather data
 */
export interface CurrentWeather {
  temperature: number;
  feelsLike: number;
  humidity: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  visibility: number;
  cloudCover: number;
  conditions: WeatherCondition[];
  sunrise?: string;
  sunset?: string;
}

/**
 * Daily forecast
 */
export interface DailyForecast {
  date: string;
  temperatureHigh: number;
  temperatureLow: number;
  humidity: number;
  windSpeed: number;
  conditions: WeatherCondition[];
  precipitation: number;
  uvIndex?: number;
}

/**
 * Weather output
 */
export interface WeatherOutput {
  location: {
    name: string;
    country: string;
    lat: number;
    lon: number;
  };
  units: 'metric' | 'imperial';
  current?: CurrentWeather;
  forecast?: DailyForecast[];
  timestamp: string;
}

/**
 * Weather Tool
 *
 * Get current weather and forecasts for any location.
 */
export class WeatherTool extends BaseTool<
  {
    location: z.ZodString;
    type: z.ZodDefault<z.ZodOptional<z.ZodEnum<['current', 'forecast', 'both']>>>;
    units: z.ZodDefault<z.ZodOptional<z.ZodEnum<['metric', 'imperial']>>>;
    forecastDays: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
  },
  WeatherOutput
> {
  readonly name = 'weather';
  readonly displayName = 'Weather';
  readonly description =
    'Get current weather conditions and forecasts for any location worldwide.';
  readonly category: ToolCategory = 'search';
  readonly version = '1.0.0';

  readonly parameters = z.object({
    location: z
      .string()
      .min(1)
      .max(200)
      .describe('City name, address, or coordinates (lat,lon)'),
    type: z
      .enum(['current', 'forecast', 'both'])
      .optional()
      .default('current')
      .describe('Type of weather data to retrieve'),
    units: z
      .enum(['metric', 'imperial'])
      .optional()
      .default('metric')
      .describe('Unit system for temperature and wind'),
    forecastDays: z
      .number()
      .int()
      .min(1)
      .max(7)
      .optional()
      .default(5)
      .describe('Number of forecast days'),
  });

  readonly permissions = {
    requiresNetwork: true,
    requiresFileSystem: false,
    requiresUserApproval: false,
    scopes: ['weather:read'],
  };

  readonly rateLimit = {
    maxCallsPerMinute: 60,
    maxCallsPerHour: 1000,
  };

  readonly examples = [
    {
      description: 'Get current weather for a city',
      input: { location: 'London, UK' },
      output: {
        location: { name: 'London', country: 'GB', lat: 51.5074, lon: -0.1278 },
        units: 'metric',
        current: {
          temperature: 15,
          feelsLike: 14,
          humidity: 72,
          conditions: [{ main: 'Clouds', description: 'overcast clouds', icon: '04d' }],
        },
        timestamp: '2024-03-15T12:00:00Z',
      },
    },
    {
      description: 'Get 5-day forecast',
      input: { location: 'New York', type: 'forecast', units: 'imperial', forecastDays: 5 },
      output: {
        location: { name: 'New York', country: 'US', lat: 40.7128, lon: -74.006 },
        units: 'imperial',
        forecast: [],
        timestamp: '2024-03-15T12:00:00Z',
      },
    },
  ];

  readonly tags = ['weather', 'forecast', 'temperature', 'information'];

  async execute(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<WeatherOutput>> {
    const { location, type, units, forecastDays } = input;

    try {
      const apiKey = process.env.OPENWEATHERMAP_API_KEY;

      if (!apiKey) {
        // Return mock data for demo purposes
        return this.getMockWeather(location, type, units, forecastDays);
      }

      // Get coordinates from location
      const coords = await this.geocode(location, apiKey);

      if (!coords) {
        return this.error('LOCATION_NOT_FOUND', `Could not find location: ${location}`);
      }

      // Fetch weather data
      const output: WeatherOutput = {
        location: coords,
        units,
        timestamp: new Date().toISOString(),
      };

      if (type === 'current' || type === 'both') {
        output.current = await this.fetchCurrentWeather(
          coords.lat,
          coords.lon,
          units,
          apiKey
        );
      }

      if (type === 'forecast' || type === 'both') {
        output.forecast = await this.fetchForecast(
          coords.lat,
          coords.lon,
          units,
          forecastDays,
          apiKey
        );
      }

      return this.success(output, {
        type: 'markdown',
        title: `Weather for ${coords.name}, ${coords.country}`,
        content: this.formatWeatherMarkdown(output),
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error occurred';
      return this.error('WEATHER_ERROR', `Weather request failed: ${errorMessage}`);
    }
  }

  /**
   * Geocode a location to coordinates
   */
  private async geocode(
    location: string,
    apiKey: string
  ): Promise<{ name: string; country: string; lat: number; lon: number } | null> {
    // Check if location is already coordinates
    const coordsMatch = location.match(/^(-?\d+\.?\d*),\s*(-?\d+\.?\d*)$/);
    if (coordsMatch) {
      return {
        name: 'Custom Location',
        country: '',
        lat: parseFloat(coordsMatch[1]),
        lon: parseFloat(coordsMatch[2]),
      };
    }

    const response = await fetch(
      `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
        location
      )}&limit=1&appid=${apiKey}`
    );

    if (!response.ok) {
      throw new Error(`Geocoding failed: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data || data.length === 0) {
      return null;
    }

    return {
      name: data[0].name,
      country: data[0].country,
      lat: data[0].lat,
      lon: data[0].lon,
    };
  }

  /**
   * Fetch current weather
   */
  private async fetchCurrentWeather(
    lat: number,
    lon: number,
    units: 'metric' | 'imperial',
    apiKey: string
  ): Promise<CurrentWeather> {
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${apiKey}`
    );

    if (!response.ok) {
      throw new Error(`Weather request failed: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      temperature: data.main.temp,
      feelsLike: data.main.feels_like,
      humidity: data.main.humidity,
      pressure: data.main.pressure,
      windSpeed: data.wind.speed,
      windDirection: data.wind.deg,
      visibility: data.visibility,
      cloudCover: data.clouds.all,
      conditions: data.weather.map((w: any) => ({
        main: w.main,
        description: w.description,
        icon: w.icon,
      })),
      sunrise: data.sys.sunrise
        ? new Date(data.sys.sunrise * 1000).toISOString()
        : undefined,
      sunset: data.sys.sunset
        ? new Date(data.sys.sunset * 1000).toISOString()
        : undefined,
    };
  }

  /**
   * Fetch forecast
   */
  private async fetchForecast(
    lat: number,
    lon: number,
    units: 'metric' | 'imperial',
    days: number,
    apiKey: string
  ): Promise<DailyForecast[]> {
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${units}&cnt=${
        days * 8
      }&appid=${apiKey}`
    );

    if (!response.ok) {
      throw new Error(`Forecast request failed: ${response.statusText}`);
    }

    const data = await response.json();

    // Group by day and extract daily forecasts
    const dailyMap: Map<string, any[]> = new Map();

    for (const item of data.list) {
      const date = item.dt_txt.split(' ')[0];
      if (!dailyMap.has(date)) {
        dailyMap.set(date, []);
      }
      dailyMap.get(date)!.push(item);
    }

    const forecasts: DailyForecast[] = [];

    for (const [date, items] of dailyMap) {
      const temps = items.map((i) => i.main.temp);
      const humidities = items.map((i) => i.main.humidity);
      const windSpeeds = items.map((i) => i.wind.speed);

      // Get most common weather condition
      const conditions = items.flatMap((i) =>
        i.weather.map((w: any) => ({
          main: w.main,
          description: w.description,
          icon: w.icon,
        }))
      );

      // Calculate precipitation
      const precipitation = items.reduce((sum, i) => {
        return sum + (i.rain?.['3h'] || 0) + (i.snow?.['3h'] || 0);
      }, 0);

      forecasts.push({
        date,
        temperatureHigh: Math.max(...temps),
        temperatureLow: Math.min(...temps),
        humidity: Math.round(humidities.reduce((a, b) => a + b, 0) / humidities.length),
        windSpeed: Math.round(
          (windSpeeds.reduce((a, b) => a + b, 0) / windSpeeds.length) * 10
        ) / 10,
        conditions: conditions.slice(0, 1),
        precipitation: Math.round(precipitation * 10) / 10,
      });
    }

    return forecasts.slice(0, days);
  }

  /**
   * Get mock weather data for demo
   */
  private getMockWeather(
    location: string,
    type: 'current' | 'forecast' | 'both',
    units: 'metric' | 'imperial',
    forecastDays: number
  ): ToolResult<WeatherOutput> {
    const output: WeatherOutput = {
      location: {
        name: location.split(',')[0].trim(),
        country: 'Demo',
        lat: 0,
        lon: 0,
      },
      units,
      timestamp: new Date().toISOString(),
    };

    if (type === 'current' || type === 'both') {
      output.current = {
        temperature: units === 'metric' ? 18 : 64,
        feelsLike: units === 'metric' ? 17 : 63,
        humidity: 65,
        pressure: 1015,
        windSpeed: units === 'metric' ? 5.5 : 12,
        windDirection: 180,
        visibility: 10000,
        cloudCover: 40,
        conditions: [
          {
            main: 'Clouds',
            description: 'partly cloudy',
            icon: '03d',
          },
        ],
      };
    }

    if (type === 'forecast' || type === 'both') {
      output.forecast = [];
      const today = new Date();

      for (let i = 0; i < forecastDays; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() + i);

        output.forecast.push({
          date: date.toISOString().split('T')[0],
          temperatureHigh: units === 'metric' ? 20 + Math.random() * 5 : 68 + Math.random() * 10,
          temperatureLow: units === 'metric' ? 12 + Math.random() * 5 : 54 + Math.random() * 10,
          humidity: 50 + Math.random() * 30,
          windSpeed: units === 'metric' ? 3 + Math.random() * 7 : 7 + Math.random() * 15,
          conditions: [
            {
              main: ['Clear', 'Clouds', 'Rain'][Math.floor(Math.random() * 3)],
              description: 'demo weather',
              icon: '01d',
            },
          ],
          precipitation: Math.random() * 5,
        });
      }
    }

    return this.success(
      output,
      {
        type: 'markdown',
        title: `Weather for ${output.location.name}`,
        content: this.formatWeatherMarkdown(output) + '\n\n*Demo data - configure OPENWEATHERMAP_API_KEY for real data*',
      },
      { source: 'demo' }
    );
  }

  /**
   * Format weather data as markdown
   */
  private formatWeatherMarkdown(output: WeatherOutput): string {
    const tempUnit = output.units === 'metric' ? 'C' : 'F';
    const speedUnit = output.units === 'metric' ? 'm/s' : 'mph';

    let markdown = `## Weather for ${output.location.name}, ${output.location.country}\n\n`;

    if (output.current) {
      const { current } = output;
      markdown += `### Current Conditions\n\n`;
      markdown += `**${current.conditions[0]?.description || 'Unknown'}**\n\n`;
      markdown += `| Metric | Value |\n`;
      markdown += `|--------|-------|\n`;
      markdown += `| Temperature | ${Math.round(current.temperature)}${tempUnit} |\n`;
      markdown += `| Feels Like | ${Math.round(current.feelsLike)}${tempUnit} |\n`;
      markdown += `| Humidity | ${current.humidity}% |\n`;
      markdown += `| Wind | ${current.windSpeed} ${speedUnit} |\n`;
      markdown += `| Pressure | ${current.pressure} hPa |\n`;
      markdown += `| Cloud Cover | ${current.cloudCover}% |\n`;

      if (current.sunrise && current.sunset) {
        markdown += `| Sunrise | ${new Date(current.sunrise).toLocaleTimeString()} |\n`;
        markdown += `| Sunset | ${new Date(current.sunset).toLocaleTimeString()} |\n`;
      }

      markdown += '\n';
    }

    if (output.forecast && output.forecast.length > 0) {
      markdown += `### ${output.forecast.length}-Day Forecast\n\n`;
      markdown += `| Date | High | Low | Conditions | Precip |\n`;
      markdown += `|------|------|-----|------------|--------|\n`;

      for (const day of output.forecast) {
        const date = new Date(day.date);
        const dateStr = date.toLocaleDateString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
        markdown += `| ${dateStr} | ${Math.round(day.temperatureHigh)}${tempUnit} | ${Math.round(
          day.temperatureLow
        )}${tempUnit} | ${day.conditions[0]?.main || 'Unknown'} | ${day.precipitation}mm |\n`;
      }
    }

    return markdown;
  }

  /**
   * Validate API credentials
   */
  async validateCredentials(): Promise<{ valid: boolean; message?: string }> {
    const apiKey = process.env.OPENWEATHERMAP_API_KEY;

    if (!apiKey) {
      return {
        valid: true,
        message: 'OpenWeatherMap API key not configured, using demo data',
      };
    }

    try {
      const response = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?q=London&appid=${apiKey}`
      );

      if (response.ok) {
        return { valid: true, message: 'OpenWeatherMap API key is valid' };
      }

      return {
        valid: false,
        message: 'OpenWeatherMap API key is invalid',
      };
    } catch {
      return {
        valid: false,
        message: 'Could not validate OpenWeatherMap API key',
      };
    }
  }
}

export default WeatherTool;
