import { IsString, IsNotEmpty, IsOptional, IsNumber, IsEnum } from 'class-validator';

export enum QuizDifficulty {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard'
}

export enum QuizType {
  MULTIPLE_CHOICE = 'multiple_choice',
  TRUE_FALSE = 'true_false',
  SHORT_ANSWER = 'short_answer'
}

export class GenerateQuizDto {
  @IsString()
  @IsNotEmpty()
  telegramUserId: string;

  @IsNumber()
  @IsOptional()
  questionCount?: number = 5;

  @IsEnum(QuizDifficulty)
  @IsOptional()
  difficulty?: QuizDifficulty = QuizDifficulty.MEDIUM;

  @IsEnum(QuizType)
  @IsOptional()
  quizType?: QuizType = QuizType.MULTIPLE_CHOICE;

  @IsString()
  @IsOptional()
  topic?: string;

  @IsString()
  @IsOptional()
  model?: string = 'gpt-3.5-turbo';
}