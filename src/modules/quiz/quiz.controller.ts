import { Controller, Post, Body, Get, Param, Delete, Query, HttpException, HttpStatus } from '@nestjs/common';
import { QuizService } from './quiz.service';
import { GenerateQuizDto } from './dto/generate-quiz.dto';
import { SubmitQuizDto } from './dto/submit-quiz.dto';
import { QuizResponseDto } from './dto/quiz-response.dto';

@Controller('quiz')
export class QuizController {
  constructor(private readonly quizService: QuizService) {}

  @Post('generate')
  async generateQuiz(@Body() generateQuizDto: GenerateQuizDto): Promise<QuizResponseDto> {
    try {
      const result = await this.quizService.generateQuiz(generateQuizDto);
      
      if (!result.success) {
        throw new HttpException(result.message, HttpStatus.BAD_REQUEST);
      }

      return result;
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to generate quiz',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post('submit')
  async submitQuiz(@Body() submitQuizDto: SubmitQuizDto): Promise<QuizResponseDto> {
    try {
      const result = await this.quizService.submitQuiz(submitQuizDto);
      
      if (!result.success) {
        throw new HttpException(result.message, HttpStatus.BAD_REQUEST);
      }

      return result;
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to submit quiz',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get(':quizId')
  async getQuiz(@Param('quizId') quizId: string) {
    try {
      const quiz = await this.quizService.getQuiz(quizId);
      
      // Don't expose correct answers for pending quizzes
      if (quiz.status === 'pending') {
        const { questions, ...quizWithoutAnswers } = quiz.toObject();
        return {
          ...quizWithoutAnswers,
          questions: questions.map((q: any) => ({
            question: q.question,
            options: q.options,
          })),
        };
      }

      return quiz;
    } catch (error) {
      throw new HttpException(
        'Quiz not found',
        HttpStatus.NOT_FOUND
      );
    }
  }

  @Get('user/:telegramUserId')
  async getUserQuizzes(
    @Param('telegramUserId') telegramUserId: string,
    @Query('limit') limit: number = 10
  ) {
    try {
      const quizzes = await this.quizService.getUserQuizzes(telegramUserId, limit);
      return { quizzes };
    } catch (error) {
      throw new HttpException(
        'Failed to get user quizzes',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get('stats/:telegramUserId')
  async getUserQuizStats(@Param('telegramUserId') telegramUserId: string) {
    try {
      const stats = await this.quizService.getUserQuizStats(telegramUserId);
      return { stats };
    } catch (error) {
      throw new HttpException(
        'Failed to get quiz stats',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Delete(':quizId')
  async deleteQuiz(@Param('quizId') quizId: string) {
    try {
      await this.quizService.deleteQuiz(quizId);
      return { message: 'Quiz deleted successfully' };
    } catch (error) {
      throw new HttpException(
        'Failed to delete quiz',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}