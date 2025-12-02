import { IsArray, IsNotEmpty, IsNumber, IsString, ValidateNested } from 'class-validator';

class AnswerDto {
  @IsString()
  @IsNotEmpty()
  questionId: string;

  @IsNumber()
  selectedAnswer: number;
}

export class SubmitQuizDto {
  @IsString()
  @IsNotEmpty()
  quizId: string;

  @IsArray()
  @ValidateNested({ each: true })
  answers: AnswerDto[];
}