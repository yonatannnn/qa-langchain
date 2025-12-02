import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { ChatOpenAI } from '@langchain/openai';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { PromptTemplate } from '@langchain/core/prompts';
import { VectorStoreService } from '../vector-store/vector-store.service';
import { UserService } from '../user/user.service';
import { Quiz, QuizQuestion, QuizResult } from './schemas/quiz.schema';
import { GenerateQuizDto, QuizDifficulty, QuizType } from './dto/generate-quiz.dto';
import { SubmitQuizDto } from './dto/submit-quiz.dto';
import { QuizResponseDto } from './dto/quiz-response.dto';

@Injectable()
export class QuizService {
  private readonly logger = new Logger(QuizService.name);
  private llm: ChatOpenAI;

  constructor(
    private configService: ConfigService,
    private vectorStoreService: VectorStoreService,
    private userService: UserService,
    @InjectModel(Quiz.name) private quizModel: Model<Quiz>,
  ) {
    this.initializeLLM();
  }

  private initializeLLM() {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    this.llm = new ChatOpenAI({
      openAIApiKey: apiKey,
      modelName: 'gpt-3.5-turbo',
      temperature: 0.7,
      maxTokens: 2000,
    });

    this.logger.log('Quiz LLM initialized successfully');
  }

  async generateQuiz(generateQuizDto: GenerateQuizDto): Promise<QuizResponseDto> {
    const startTime = Date.now();
    
    try {
      const { telegramUserId, questionCount, difficulty, quizType, topic, model } = generateQuizDto;

      this.logger.log(`Generating quiz for user ${telegramUserId}, ${questionCount} questions, difficulty: ${difficulty}`);

      // Check if user exists
      await this.userService.findByTelegramUserId(telegramUserId);

      // Search for relevant text chunks for quiz generation
      const searchQuery = topic || 'general knowledge from the text';
      const relevantChunks = await this.vectorStoreService.searchSimilarTexts(
        telegramUserId,
        searchQuery,
        Math.max(10, questionCount * 2) // Get more chunks for variety
      );

      if (relevantChunks.length === 0) {
        return new QuizResponseDto({
          success: false,
          message: "I don't have enough information to generate a quiz. Please add some text first using the /store endpoint.",
        });
      }

      this.logger.log(`Found ${relevantChunks.length} relevant chunks for quiz generation`);

      // Switch model if specified - reinitialize the LLM because modelName is not mutable
      if (model && model !== 'gpt-3.5-turbo') {
        const apiKey = this.configService.get<string>('OPENAI_API_KEY');
        if (!apiKey) {
          throw new Error('OPENAI_API_KEY is not configured');
        }
        this.llm = new ChatOpenAI({
          openAIApiKey: apiKey,
          modelName: model,
          temperature: 0.7,
          maxTokens: 2000,
        });
      }

      // Create context from relevant chunks
      const context = this.buildContext(relevantChunks);
      
      // Generate quiz using LLM
      const questions = await this.generateQuizQuestions(
        context, 
        questionCount, 
        difficulty, 
        quizType
      );

      // Create quiz title
      const title = await this.generateQuizTitle(context, topic);

      // Save quiz to database
      const quiz = new this.quizModel({
        telegramUserId,
        title,
        questions,
        status: 'pending',
        metadata: {
          sourceChunks: relevantChunks.map(chunk => chunk.id),
          totalChunksUsed: relevantChunks.length,
          difficulty,
          quizType,
          topics: topic ? [topic] : this.extractTopics(context),
          modelUsed: model,
          generationTime: Date.now() - startTime,
        },
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      });

      const savedQuiz = await quiz.save();

      this.logger.log(`Quiz generated successfully with ID: ${savedQuiz._id}`);

      return new QuizResponseDto({
        success: true,
        message: `Quiz generated successfully with ${questions.length} questions`,
        quizId: savedQuiz._id.toString(),
        quiz: {
          id: savedQuiz._id,
          title: savedQuiz.title,
          questions: savedQuiz.questions.map((q, index) => ({
            id: index,
            question: q.question,
            options: q.options,
            // Don't include correct answer in response
          })),
          questionCount: savedQuiz.questions.length,
          difficulty: savedQuiz.metadata.difficulty,
          expiresAt: savedQuiz.expiresAt,
        },
      });

    } catch (error) {
      this.logger.error('Error generating quiz:', error);
      
      return new QuizResponseDto({
        success: false,
        message: `Failed to generate quiz: ${error.message}`,
      });
    }
  }

  private buildContext(chunks: any[]): string {
    const contextParts = chunks.map((chunk, index) => 
      `[Source ${index + 1}]:\n${chunk.content}\n`
    );
    
    return contextParts.join('\n');
  }

  private async generateQuizQuestions(
    context: string, 
    questionCount: number,
    difficulty: QuizDifficulty,
    quizType: QuizType
  ): Promise<QuizQuestion[]> {
    const promptTemplate = PromptTemplate.fromTemplate(`
Based on the following context, generate {questionCount} {difficulty} level {quizType} questions.
Each question should have 4 options and one correct answer.

CONTEXT:
{context}

INSTRUCTIONS:
- Create questions that test understanding of the key concepts
- Make sure questions are answerable from the context only
- For multiple choice: provide 4 plausible options, one clearly correct
- For true/false: provide "True" and "False" as options
- Include brief explanations for the correct answers
- Return ONLY valid JSON in this exact format:
[
  {{
    "question": "question text",
    "options": ["option1", "option2", "option3", "option4"],
    "correctAnswer": 0,
    "explanation": "brief explanation"
  }}
]

Difficulty: {difficulty}
Number of questions: {questionCount}
Question type: {quizType}

JSON OUTPUT:
`);

    const chain = promptTemplate.pipe(this.llm).pipe(new StringOutputParser());

    const response = await chain.invoke({
      context: context,
      questionCount: questionCount,
      difficulty: difficulty,
      quizType: quizType,
    });

    // Parse the JSON response
    try {
      const questions = JSON.parse(response.trim());
      
      // Validate the questions structure
      if (!Array.isArray(questions)) {
        throw new Error('Generated questions are not in array format');
      }

      return questions.map((q, index) => ({
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation || `Correct answer is option ${q.correctAnswer + 1}`,
      }));

    } catch (parseError) {
      this.logger.error('Failed to parse generated quiz questions:', parseError);
      this.logger.debug('Raw LLM response:', response);
      throw new Error('Failed to generate valid quiz questions');
    }
  }

  private async generateQuizTitle(context: string, topic?: string): Promise<string> {
    if (topic) {
      return `${topic} Quiz`;
    }

    const promptTemplate = PromptTemplate.fromTemplate(`
Based on the following context, generate a short, engaging quiz title (max 5 words):

CONTEXT:
{context}

QUIZ TITLE:
`);

    const chain = promptTemplate.pipe(this.llm).pipe(new StringOutputParser());
    const title = await chain.invoke({ context });
    
    return title.trim().replace(/["']/g, '');
  }

  private extractTopics(context: string): string[] {
    // Simple topic extraction - in production you might use more sophisticated NLP
    const topics = new Set<string>();
    const commonTopics = ['technology', 'science', 'history', 'programming', 'ai', 'machine learning', 'framework'];
    
    commonTopics.forEach(topic => {
      if (context.toLowerCase().includes(topic)) {
        topics.add(topic);
      }
    });

    return Array.from(topics).slice(0, 3);
  }

  async getQuiz(quizId: string): Promise<Quiz> {
    const quiz = await this.quizModel.findById(quizId);
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    if (quiz.expiresAt < new Date()) {
      quiz.status = 'expired';
      await quiz.save();
    }

    return quiz;
  }

  async submitQuiz(submitQuizDto: SubmitQuizDto): Promise<QuizResponseDto> {
    try {
      const { quizId, answers } = submitQuizDto;

      const quiz = await this.getQuiz(quizId);

      if (quiz.status !== 'pending') {
        throw new Error('Quiz has already been completed or expired');
      }

      if (quiz.expiresAt < new Date()) {
        throw new Error('Quiz has expired');
      }

      // Calculate results
      const result = this.calculateResults(quiz.questions, answers);

      // Update quiz with results
      quiz.result = result;
      quiz.status = 'completed';
      await quiz.save();

      return new QuizResponseDto({
        success: true,
        message: `Quiz completed! Score: ${result.score}%`,
        result: {
          score: result.score,
          correctAnswers: result.correctAnswers,
          totalQuestions: result.totalQuestions,
          answers: result.answers.map(answer => ({
            questionIndex: answer.questionIndex,
            question: quiz.questions[answer.questionIndex].question,
            selectedOption: quiz.questions[answer.questionIndex].options[answer.selectedAnswer],
            correctOption: quiz.questions[answer.questionIndex].options[answer.correctAnswer],
            isCorrect: answer.isCorrect,
            explanation: answer.isCorrect ? undefined : quiz.questions[answer.questionIndex].explanation,
          })),
        },
      });

    } catch (error) {
      this.logger.error('Error submitting quiz:', error);
      
      return new QuizResponseDto({
        success: false,
        message: `Failed to submit quiz: ${error.message}`,
      });
    }
  }

  private calculateResults(questions: QuizQuestion[], userAnswers: any[]): QuizResult {
    let correctAnswers = 0;
    const answerDetails = [];

    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      const userAnswer = userAnswers.find(a => a.questionId === i.toString());
      
      const isCorrect = userAnswer && userAnswer.selectedAnswer === question.correctAnswer;
      
      if (isCorrect) {
        correctAnswers++;
      }

      answerDetails.push({
        questionIndex: i,
        selectedAnswer: userAnswer ? userAnswer.selectedAnswer : -1,
        isCorrect,
        correctAnswer: question.correctAnswer,
      });
    }

    const score = Math.round((correctAnswers / questions.length) * 100);

    return {
      score,
      totalQuestions: questions.length,
      correctAnswers,
      incorrectAnswers: questions.length - correctAnswers,
      answers: answerDetails,
    };
  }

  async getUserQuizzes(telegramUserId: string, limit: number = 10): Promise<Quiz[]> {
    return await this.quizModel
      .find({ telegramUserId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
  }

  async deleteQuiz(quizId: string): Promise<void> {
    const result = await this.quizModel.deleteOne({ _id: quizId });
    if (result.deletedCount === 0) {
      throw new NotFoundException('Quiz not found');
    }
  }

  async getUserQuizStats(telegramUserId: string): Promise<{
    totalQuizzes: number;
    completedQuizzes: number;
    averageScore: number;
    bestScore: number;
    quizzesByDifficulty: Record<string, number>;
  }> {
    const quizzes = await this.quizModel.find({ 
      telegramUserId, 
      status: 'completed' 
    });

    if (quizzes.length === 0) {
      return {
        totalQuizzes: 0,
        completedQuizzes: 0,
        averageScore: 0,
        bestScore: 0,
        quizzesByDifficulty: {},
      };
    }

    const totalScore = quizzes.reduce((sum, quiz) => sum + (quiz.result?.score || 0), 0);
    const bestScore = Math.max(...quizzes.map(quiz => quiz.result?.score || 0));
    
    const quizzesByDifficulty = quizzes.reduce((acc, quiz) => {
      const difficulty = quiz.metadata?.difficulty || 'unknown';
      acc[difficulty] = (acc[difficulty] || 0) + 1;
      return acc;
    }, {});

    return {
      totalQuizzes: await this.quizModel.countDocuments({ telegramUserId }),
      completedQuizzes: quizzes.length,
      averageScore: Math.round(totalScore / quizzes.length),
      bestScore,
      quizzesByDifficulty,
    };
  }
}