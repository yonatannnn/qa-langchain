export class QuizResponseDto {
  success: boolean;
  message: string;
  quizId?: string;
  quiz?: any;
  result?: any;

  constructor(partial: Partial<QuizResponseDto>) {
    Object.assign(this, partial);
  }
}