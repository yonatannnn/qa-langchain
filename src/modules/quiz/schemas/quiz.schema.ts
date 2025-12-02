import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type QuizQuestion = {
  question: string;
  options: string[];
  correctAnswer: number; // index of correct option
  explanation?: string;
};

export type QuizResult = {
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  answers: {
    questionIndex: number;
    selectedAnswer: number;
    isCorrect: boolean;
    correctAnswer: number;
  }[];
};

@Schema({ timestamps: true })
export class Quiz extends Document {
  @Prop({ required: true })
  telegramUserId: string;

  @Prop({ required: true })
  title: string;

  @Prop({ type: [Object], required: true })
  questions: QuizQuestion[];

  @Prop({ default: 'pending' }) // pending, completed, expired
  status: string;

  @Prop({ type: Object })
  result?: QuizResult;

  @Prop({ default: Date.now })
  createdAt: Date;

  @Prop({ default: () => Date.now() + 24 * 60 * 60 * 1000 }) // 24 hours expiry
  expiresAt: Date;

  @Prop({ type: Object })
  metadata?: {
    sourceChunks?: string[];
    totalChunksUsed?: number;
    difficulty?: string;
    topics?: string[];
    modelUsed?: string;
    generationTime?: number;
  };
}

export const QuizSchema = SchemaFactory.createForClass(Quiz);