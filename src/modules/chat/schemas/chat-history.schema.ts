import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class ChatHistory extends Document {
  @Prop({ required: true })
  telegramUserId: string;

  @Prop({ required: true, enum: ['user', 'assistant', 'system'] })
  role: string;

  @Prop({ required: true })
  content: string;

  @Prop({ type: Object })
  metadata?: {
    question?: string;
    answer?: string;
    chunkCount?: number;
    modelUsed?: string;
    processingTime?: number;
    sources?: string[];
  };

  @Prop({ default: Date.now })
  timestamp: Date;
}

export const ChatHistorySchema = SchemaFactory.createForClass(ChatHistory);