import { IsString, IsNotEmpty, IsOptional, IsNumber } from 'class-validator';

export class AskQuestionDto {
  @IsString()
  @IsNotEmpty()
  telegramUserId: string;

  @IsString()
  @IsNotEmpty()
  question: string;

  @IsNumber()
  @IsOptional()
  maxResults?: number = 5;

  @IsString()
  @IsOptional()
  model?: string = 'gpt-3.5-turbo';
}