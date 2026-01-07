/**
 * Calculator Tool
 *
 * Performs mathematical calculations including basic arithmetic,
 * scientific functions, and expression evaluation.
 */

import { z } from 'zod';
import type { ToolContext, ToolCategory } from '@ash/shared';
import { BaseTool } from '../base/tool.base.js';
import type { ToolResult } from '../base/tool.base.js';

/**
 * Calculator operation types
 */
type Operation =
  | 'evaluate'
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide'
  | 'power'
  | 'sqrt'
  | 'log'
  | 'ln'
  | 'sin'
  | 'cos'
  | 'tan'
  | 'factorial'
  | 'percentage'
  | 'convert';

/**
 * Conversion categories
 */
type ConversionCategory = 'length' | 'weight' | 'temperature' | 'area' | 'volume' | 'time' | 'data';

/**
 * Calculator output
 */
export interface CalculatorOutput {
  operation: string;
  input: string;
  result: number | string;
  steps?: string[];
  formatted: string;
}

/**
 * Calculator Tool
 *
 * Perform mathematical calculations and unit conversions.
 */
export class CalculatorTool extends BaseTool<
  {
    operation: z.ZodEnum<[
      'evaluate',
      'add',
      'subtract',
      'multiply',
      'divide',
      'power',
      'sqrt',
      'log',
      'ln',
      'sin',
      'cos',
      'tan',
      'factorial',
      'percentage',
      'convert'
    ]>;
    expression: z.ZodOptional<z.ZodString>;
    numbers: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    value: z.ZodOptional<z.ZodNumber>;
    base: z.ZodOptional<z.ZodNumber>;
    percentage: z.ZodOptional<z.ZodNumber>;
    conversion: z.ZodOptional<
      z.ZodObject<{
        category: z.ZodEnum<['length', 'weight', 'temperature', 'area', 'volume', 'time', 'data']>;
        from: z.ZodString;
        to: z.ZodString;
        value: z.ZodNumber;
      }>
    >;
    precision: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
  },
  CalculatorOutput
> {
  readonly name = 'calculator';
  readonly displayName = 'Calculator';
  readonly description =
    'Perform mathematical calculations including arithmetic, scientific functions, and unit conversions.';
  readonly category: ToolCategory = 'productivity';
  readonly version = '1.0.0';

  readonly parameters = z.object({
    operation: z
      .enum([
        'evaluate',
        'add',
        'subtract',
        'multiply',
        'divide',
        'power',
        'sqrt',
        'log',
        'ln',
        'sin',
        'cos',
        'tan',
        'factorial',
        'percentage',
        'convert',
      ])
      .describe('The mathematical operation to perform'),
    expression: z
      .string()
      .max(500)
      .optional()
      .describe('Mathematical expression to evaluate (for evaluate operation)'),
    numbers: z
      .array(z.number())
      .max(100)
      .optional()
      .describe('Array of numbers for arithmetic operations'),
    value: z.number().optional().describe('Single value for unary operations'),
    base: z.number().optional().describe('Base for logarithm (default: 10)'),
    percentage: z.number().optional().describe('Percentage value for percentage calculations'),
    conversion: z
      .object({
        category: z.enum([
          'length',
          'weight',
          'temperature',
          'area',
          'volume',
          'time',
          'data',
        ]),
        from: z.string(),
        to: z.string(),
        value: z.number(),
      })
      .optional()
      .describe('Unit conversion parameters'),
    precision: z
      .number()
      .int()
      .min(0)
      .max(15)
      .optional()
      .default(6)
      .describe('Decimal precision for results'),
  });

  readonly permissions = {
    requiresNetwork: false,
    requiresFileSystem: false,
    requiresUserApproval: false,
    scopes: [],
  };

  readonly examples = [
    {
      description: 'Evaluate a mathematical expression',
      input: { operation: 'evaluate', expression: '(5 + 3) * 2 - 10 / 2' },
      output: {
        operation: 'evaluate',
        input: '(5 + 3) * 2 - 10 / 2',
        result: 11,
        formatted: '11',
      },
    },
    {
      description: 'Calculate square root',
      input: { operation: 'sqrt', value: 144 },
      output: {
        operation: 'sqrt',
        input: '144',
        result: 12,
        formatted: '12',
      },
    },
    {
      description: 'Convert units',
      input: {
        operation: 'convert',
        conversion: { category: 'length', from: 'km', to: 'miles', value: 10 },
      },
      output: {
        operation: 'convert',
        input: '10 km to miles',
        result: 6.21371,
        formatted: '6.21371 miles',
      },
    },
  ];

  readonly tags = ['math', 'calculation', 'conversion', 'arithmetic', 'scientific'];

  // Unit conversion factors
  private readonly conversionFactors: Record<
    ConversionCategory,
    Record<string, number>
  > = {
    length: {
      mm: 0.001,
      cm: 0.01,
      m: 1,
      km: 1000,
      inch: 0.0254,
      ft: 0.3048,
      yard: 0.9144,
      mile: 1609.344,
      miles: 1609.344,
    },
    weight: {
      mg: 0.000001,
      g: 0.001,
      kg: 1,
      lb: 0.453592,
      lbs: 0.453592,
      oz: 0.0283495,
      ton: 1000,
    },
    temperature: {
      // Special handling - not simple multiplication
      c: 1,
      celsius: 1,
      f: 1,
      fahrenheit: 1,
      k: 1,
      kelvin: 1,
    },
    area: {
      sqmm: 0.000001,
      sqcm: 0.0001,
      sqm: 1,
      sqkm: 1000000,
      sqft: 0.092903,
      sqyard: 0.836127,
      acre: 4046.86,
      hectare: 10000,
    },
    volume: {
      ml: 0.001,
      l: 1,
      liter: 1,
      gal: 3.78541,
      gallon: 3.78541,
      qt: 0.946353,
      pt: 0.473176,
      cup: 0.236588,
      floz: 0.0295735,
    },
    time: {
      ms: 0.001,
      s: 1,
      sec: 1,
      min: 60,
      hr: 3600,
      hour: 3600,
      day: 86400,
      week: 604800,
      month: 2629746,
      year: 31556952,
    },
    data: {
      bit: 0.125,
      byte: 1,
      kb: 1024,
      mb: 1048576,
      gb: 1073741824,
      tb: 1099511627776,
    },
  };

  async execute(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<CalculatorOutput>> {
    const { operation, precision } = input;

    try {
      switch (operation) {
        case 'evaluate':
          return this.evaluateExpression(input.expression, precision);
        case 'add':
          return this.add(input.numbers, precision);
        case 'subtract':
          return this.subtract(input.numbers, precision);
        case 'multiply':
          return this.multiply(input.numbers, precision);
        case 'divide':
          return this.divide(input.numbers, precision);
        case 'power':
          return this.power(input.numbers, precision);
        case 'sqrt':
          return this.sqrt(input.value, precision);
        case 'log':
          return this.log(input.value, input.base, precision);
        case 'ln':
          return this.ln(input.value, precision);
        case 'sin':
          return this.sin(input.value, precision);
        case 'cos':
          return this.cos(input.value, precision);
        case 'tan':
          return this.tan(input.value, precision);
        case 'factorial':
          return this.factorial(input.value);
        case 'percentage':
          return this.percentage(input.value, input.percentage, precision);
        case 'convert':
          return this.convert(input.conversion, precision);
        default:
          return this.error('INVALID_OPERATION', `Unknown operation: ${operation}`);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error occurred';
      return this.error('CALCULATION_ERROR', `Calculation failed: ${errorMessage}`);
    }
  }

  /**
   * Evaluate a mathematical expression
   */
  private evaluateExpression(
    expression?: string,
    precision?: number
  ): ToolResult<CalculatorOutput> {
    if (!expression) {
      return this.error('MISSING_EXPRESSION', 'Expression is required');
    }

    // Sanitize expression - only allow safe characters
    const sanitized = expression.replace(/[^0-9+\-*/().%^\s]/g, '');

    if (sanitized !== expression.replace(/\s/g, '')) {
      return this.error(
        'INVALID_EXPRESSION',
        'Expression contains invalid characters'
      );
    }

    try {
      // Replace ^ with ** for exponentiation
      const jsExpression = sanitized.replace(/\^/g, '**');

      // Use Function constructor for safe evaluation
      const result = Function(`"use strict"; return (${jsExpression})`)();

      if (typeof result !== 'number' || !isFinite(result)) {
        return this.error('INVALID_RESULT', 'Expression did not evaluate to a valid number');
      }

      const rounded = this.round(result, precision);

      return this.success(
        {
          operation: 'evaluate',
          input: expression,
          result: rounded,
          formatted: this.formatNumber(rounded),
        },
        {
          type: 'text',
          title: 'Calculation Result',
          content: `${expression} = ${this.formatNumber(rounded)}`,
        }
      );
    } catch (error) {
      return this.error('EVALUATION_ERROR', 'Failed to evaluate expression');
    }
  }

  /**
   * Add numbers
   */
  private add(numbers?: number[], precision?: number): ToolResult<CalculatorOutput> {
    if (!numbers || numbers.length < 2) {
      return this.error('MISSING_NUMBERS', 'At least 2 numbers are required for addition');
    }

    const result = numbers.reduce((sum, n) => sum + n, 0);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'add',
        input: numbers.join(' + '),
        result: rounded,
        formatted: this.formatNumber(rounded),
        steps: [`${numbers.join(' + ')} = ${this.formatNumber(rounded)}`],
      },
      {
        type: 'text',
        title: 'Addition',
        content: `${numbers.join(' + ')} = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Subtract numbers
   */
  private subtract(numbers?: number[], precision?: number): ToolResult<CalculatorOutput> {
    if (!numbers || numbers.length < 2) {
      return this.error('MISSING_NUMBERS', 'At least 2 numbers are required for subtraction');
    }

    const result = numbers.reduce((diff, n, i) => (i === 0 ? n : diff - n));
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'subtract',
        input: numbers.join(' - '),
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Subtraction',
        content: `${numbers.join(' - ')} = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Multiply numbers
   */
  private multiply(numbers?: number[], precision?: number): ToolResult<CalculatorOutput> {
    if (!numbers || numbers.length < 2) {
      return this.error('MISSING_NUMBERS', 'At least 2 numbers are required for multiplication');
    }

    const result = numbers.reduce((product, n) => product * n, 1);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'multiply',
        input: numbers.join(' x '),
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Multiplication',
        content: `${numbers.join(' x ')} = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Divide numbers
   */
  private divide(numbers?: number[], precision?: number): ToolResult<CalculatorOutput> {
    if (!numbers || numbers.length < 2) {
      return this.error('MISSING_NUMBERS', 'At least 2 numbers are required for division');
    }

    // Check for division by zero
    if (numbers.slice(1).some((n) => n === 0)) {
      return this.error('DIVISION_BY_ZERO', 'Cannot divide by zero');
    }

    const result = numbers.reduce((quotient, n, i) => (i === 0 ? n : quotient / n));
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'divide',
        input: numbers.join(' / '),
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Division',
        content: `${numbers.join(' / ')} = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Power (exponentiation)
   */
  private power(numbers?: number[], precision?: number): ToolResult<CalculatorOutput> {
    if (!numbers || numbers.length !== 2) {
      return this.error('MISSING_NUMBERS', 'Exactly 2 numbers are required (base and exponent)');
    }

    const [base, exponent] = numbers;
    const result = Math.pow(base, exponent);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'power',
        input: `${base}^${exponent}`,
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Exponentiation',
        content: `${base}^${exponent} = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Square root
   */
  private sqrt(value?: number, precision?: number): ToolResult<CalculatorOutput> {
    if (value === undefined) {
      return this.error('MISSING_VALUE', 'Value is required for square root');
    }

    if (value < 0) {
      return this.error('INVALID_VALUE', 'Cannot calculate square root of negative number');
    }

    const result = Math.sqrt(value);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'sqrt',
        input: `sqrt(${value})`,
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Square Root',
        content: `sqrt(${value}) = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Logarithm (base 10 by default)
   */
  private log(value?: number, base?: number, precision?: number): ToolResult<CalculatorOutput> {
    if (value === undefined) {
      return this.error('MISSING_VALUE', 'Value is required for logarithm');
    }

    if (value <= 0) {
      return this.error('INVALID_VALUE', 'Logarithm requires a positive number');
    }

    const logBase = base || 10;
    const result = Math.log(value) / Math.log(logBase);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'log',
        input: `log_${logBase}(${value})`,
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Logarithm',
        content: `log_${logBase}(${value}) = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Natural logarithm
   */
  private ln(value?: number, precision?: number): ToolResult<CalculatorOutput> {
    if (value === undefined) {
      return this.error('MISSING_VALUE', 'Value is required for natural logarithm');
    }

    if (value <= 0) {
      return this.error('INVALID_VALUE', 'Natural logarithm requires a positive number');
    }

    const result = Math.log(value);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'ln',
        input: `ln(${value})`,
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Natural Logarithm',
        content: `ln(${value}) = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Sine (input in degrees)
   */
  private sin(value?: number, precision?: number): ToolResult<CalculatorOutput> {
    if (value === undefined) {
      return this.error('MISSING_VALUE', 'Angle is required for sine');
    }

    const radians = (value * Math.PI) / 180;
    const result = Math.sin(radians);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'sin',
        input: `sin(${value} deg)`,
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Sine',
        content: `sin(${value} deg) = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Cosine (input in degrees)
   */
  private cos(value?: number, precision?: number): ToolResult<CalculatorOutput> {
    if (value === undefined) {
      return this.error('MISSING_VALUE', 'Angle is required for cosine');
    }

    const radians = (value * Math.PI) / 180;
    const result = Math.cos(radians);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'cos',
        input: `cos(${value} deg)`,
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Cosine',
        content: `cos(${value} deg) = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Tangent (input in degrees)
   */
  private tan(value?: number, precision?: number): ToolResult<CalculatorOutput> {
    if (value === undefined) {
      return this.error('MISSING_VALUE', 'Angle is required for tangent');
    }

    // Check for undefined tangent (90, 270, etc.)
    if (Math.abs(value % 180 - 90) < 0.0001) {
      return this.error('UNDEFINED_RESULT', 'Tangent is undefined at this angle');
    }

    const radians = (value * Math.PI) / 180;
    const result = Math.tan(radians);
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'tan',
        input: `tan(${value} deg)`,
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Tangent',
        content: `tan(${value} deg) = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Factorial
   */
  private factorial(value?: number): ToolResult<CalculatorOutput> {
    if (value === undefined) {
      return this.error('MISSING_VALUE', 'Value is required for factorial');
    }

    if (!Number.isInteger(value) || value < 0) {
      return this.error('INVALID_VALUE', 'Factorial requires a non-negative integer');
    }

    if (value > 170) {
      return this.error('OVERFLOW', 'Factorial too large to compute');
    }

    let result = 1;
    for (let i = 2; i <= value; i++) {
      result *= i;
    }

    return this.success(
      {
        operation: 'factorial',
        input: `${value}!`,
        result,
        formatted: this.formatNumber(result),
      },
      {
        type: 'text',
        title: 'Factorial',
        content: `${value}! = ${this.formatNumber(result)}`,
      }
    );
  }

  /**
   * Percentage calculation
   */
  private percentage(
    value?: number,
    percentage?: number,
    precision?: number
  ): ToolResult<CalculatorOutput> {
    if (value === undefined || percentage === undefined) {
      return this.error('MISSING_VALUES', 'Both value and percentage are required');
    }

    const result = (value * percentage) / 100;
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'percentage',
        input: `${percentage}% of ${value}`,
        result: rounded,
        formatted: this.formatNumber(rounded),
      },
      {
        type: 'text',
        title: 'Percentage',
        content: `${percentage}% of ${value} = ${this.formatNumber(rounded)}`,
      }
    );
  }

  /**
   * Unit conversion
   */
  private convert(
    conversion?: {
      category: ConversionCategory;
      from: string;
      to: string;
      value: number;
    },
    precision?: number
  ): ToolResult<CalculatorOutput> {
    if (!conversion) {
      return this.error('MISSING_CONVERSION', 'Conversion parameters are required');
    }

    const { category, from, to, value } = conversion;
    const fromLower = from.toLowerCase();
    const toLower = to.toLowerCase();

    // Handle temperature separately
    if (category === 'temperature') {
      return this.convertTemperature(value, fromLower, toLower, precision);
    }

    const factors = this.conversionFactors[category];

    if (!factors[fromLower]) {
      return this.error('INVALID_UNIT', `Unknown unit: ${from}`);
    }

    if (!factors[toLower]) {
      return this.error('INVALID_UNIT', `Unknown unit: ${to}`);
    }

    // Convert to base unit, then to target unit
    const baseValue = value * factors[fromLower];
    const result = baseValue / factors[toLower];
    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'convert',
        input: `${value} ${from} to ${to}`,
        result: rounded,
        formatted: `${this.formatNumber(rounded)} ${to}`,
      },
      {
        type: 'text',
        title: 'Unit Conversion',
        content: `${value} ${from} = ${this.formatNumber(rounded)} ${to}`,
      }
    );
  }

  /**
   * Temperature conversion
   */
  private convertTemperature(
    value: number,
    from: string,
    to: string,
    precision?: number
  ): ToolResult<CalculatorOutput> {
    let celsius: number;

    // Convert to Celsius first
    switch (from) {
      case 'c':
      case 'celsius':
        celsius = value;
        break;
      case 'f':
      case 'fahrenheit':
        celsius = (value - 32) * (5 / 9);
        break;
      case 'k':
      case 'kelvin':
        celsius = value - 273.15;
        break;
      default:
        return this.error('INVALID_UNIT', `Unknown temperature unit: ${from}`);
    }

    // Convert from Celsius to target
    let result: number;
    switch (to) {
      case 'c':
      case 'celsius':
        result = celsius;
        break;
      case 'f':
      case 'fahrenheit':
        result = celsius * (9 / 5) + 32;
        break;
      case 'k':
      case 'kelvin':
        result = celsius + 273.15;
        break;
      default:
        return this.error('INVALID_UNIT', `Unknown temperature unit: ${to}`);
    }

    const rounded = this.round(result, precision);

    return this.success(
      {
        operation: 'convert',
        input: `${value} ${from} to ${to}`,
        result: rounded,
        formatted: `${this.formatNumber(rounded)} ${to}`,
      },
      {
        type: 'text',
        title: 'Temperature Conversion',
        content: `${value} ${from} = ${this.formatNumber(rounded)} ${to}`,
      }
    );
  }

  /**
   * Round to precision
   */
  private round(value: number, precision?: number): number {
    const p = precision ?? 6;
    const multiplier = Math.pow(10, p);
    return Math.round(value * multiplier) / multiplier;
  }

  /**
   * Format number for display
   */
  private formatNumber(value: number): string {
    if (Math.abs(value) >= 1e10 || (Math.abs(value) < 1e-6 && value !== 0)) {
      return value.toExponential(6);
    }
    return value.toLocaleString('en-US', { maximumFractionDigits: 10 });
  }
}

export default CalculatorTool;
