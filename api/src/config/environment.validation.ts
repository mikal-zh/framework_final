import { plainToInstance, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUrl,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum NodeEnvironment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

const DEFAULT_PORT = 3000;
const MIN_SECRET_LENGTH = 16;
const MIN_BCRYPT_ROUNDS = 4;
const MAX_BCRYPT_ROUNDS = 15;

/**
 * Shape of the environment variables the API needs to start.
 * Every variable is validated once at boot so a missing value fails fast with a clear message.
 */
export class EnvironmentVariables {
  @IsEnum(NodeEnvironment)
  NODE_ENV: NodeEnvironment = NodeEnvironment.Development;

  @Type(() => Number)
  @IsInt()
  PORT = DEFAULT_PORT;

  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  @IsString()
  @MinLength(MIN_SECRET_LENGTH)
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @IsNotEmpty()
  JWT_ACCESS_TTL!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  REFRESH_TOKEN_TTL_DAYS!: number;

  @Type(() => Number)
  @IsInt()
  @Min(MIN_BCRYPT_ROUNDS)
  @Max(MAX_BCRYPT_ROUNDS)
  BCRYPT_SALT_ROUNDS!: number;

  @IsUrl({ require_tld: false })
  CORS_ORIGIN!: string;

  @IsString()
  @IsNotEmpty()
  SMTP_HOST!: string;

  @Type(() => Number)
  @IsInt()
  SMTP_PORT!: number;

  @IsString()
  @IsNotEmpty()
  MAIL_FROM!: string;

  @IsString()
  @IsNotEmpty()
  UPLOAD_DIR!: string;

  @IsUrl({ require_tld: false })
  APP_URL!: string;
}

/**
 * Validates the raw `process.env` object when the ConfigModule starts.
 *
 * @param rawEnvironment - Environment variables as loaded by `@nestjs/config`.
 * @returns The typed and converted environment variables.
 * @throws Error listing every invalid or missing variable.
 */
export function validateEnvironment(
  rawEnvironment: Record<string, unknown>,
): EnvironmentVariables {
  const environment = plainToInstance(EnvironmentVariables, rawEnvironment);
  const validationErrors = validateSync(environment, {
    skipMissingProperties: false,
  });
  if (validationErrors.length > 0) {
    const messages = validationErrors.flatMap((validationError) =>
      Object.values(validationError.constraints ?? {}),
    );
    throw new Error(
      `Invalid environment variables:\n- ${messages.join('\n- ')}`,
    );
  }
  return environment;
}
