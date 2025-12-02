import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { ChatOpenAI } from '@langchain/openai';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { PromptTemplate } from '@langchain/core/prompts';
import { VectorStoreService } from '../vector-store/vector-store.service';
import { UserService } from '../user/user.service';
import { ChatHistory } from './schemas/chat-history.schema';
import { AskQuestionDto } from './dto/ask-question.dto';
import { AskQuestionResponseDto } from './dto/ask-question-response.dto';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private llm: ChatOpenAI;

  constructor(
    private configService: ConfigService,
    private vectorStoreService: VectorStoreService,
    private userService: UserService,
    @InjectModel(ChatHistory.name) private chatHistoryModel: Model<ChatHistory>,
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
      maxTokens: 1000,
    });

    this.logger.log('LLM initialized successfully');
  }

  async askQuestion(askQuestionDto: AskQuestionDto): Promise<AskQuestionResponseDto> {
    const startTime = Date.now();
    const telegramUserId = askQuestionDto.telegramUserId;
    
    try {
      const { question, maxResults, model } = askQuestionDto;

      this.logger.log(`Processing question for user ${telegramUserId}: ${question}`);

      // Check if user exists
      await this.userService.findByTelegramUserId(telegramUserId);

      // Save user question to history
      await this.saveMessage(telegramUserId, 'user', question);

      // Search for relevant text chunks
      const relevantChunks = await this.vectorStoreService.searchSimilarTexts(
        telegramUserId,
        question,
        maxResults
      );

      let answer: string;
      let metadata = {};

      if (relevantChunks.length === 0) {
        answer = "I don't have enough information to answer your question. Please add some text first using the /store endpoint.";
        metadata = {
          chunkCount: 0,
          noContext: true
        };
      } else {
        this.logger.log(`Found ${relevantChunks.length} relevant chunks`);

        // Switch model if specified by creating a new LLM instance for this request
        if (model && model !== 'gpt-3.5-turbo') {
          const apiKey = this.configService.get<string>('OPENAI_API_KEY');
          if (!apiKey) {
            throw new Error('OPENAI_API_KEY is not configured');
          }
          this.llm = new ChatOpenAI({
            openAIApiKey: apiKey,
            modelName: model,
            temperature: 0.7,
          });
        }

        // Create context from relevant chunks
        const context = this.buildContext(relevantChunks);
        
        // Generate answer using LLM
        answer = await this.generateAnswer(question, context);

        metadata = {
          question: question,
          answer: answer,
          chunkCount: relevantChunks.length,
          modelUsed: model,
          processingTime: Date.now() - startTime,
          sources: relevantChunks.map(chunk => 
            `Session ${chunk.metadata.sessionId}, Chunk ${chunk.metadata.chunkIndex + 1}`
          ),
        };
      }

      // Save assistant response to history
      await this.saveMessage(telegramUserId, 'assistant', answer, metadata);

      return new AskQuestionResponseDto({
        success: true,
        answer: answer,
        sources: relevantChunks.length > 0 ? 
          relevantChunks.map(chunk => `Session ${chunk.metadata.sessionId}, Chunk ${chunk.metadata.chunkIndex + 1}`) 
          : undefined,
        chunkCount: relevantChunks.length,
        modelUsed: model,
        processingTime: Date.now() - startTime,
      });

    } catch (error) {
      this.logger.error('Error processing question:', error);
      
      const errorMessage = `Sorry, I encountered an error while processing your question: ${error.message}`;
      
      // Save error message to history
      await this.saveMessage(telegramUserId, 'assistant', errorMessage, {
        error: true,
        errorMessage: error.message
      });

      return new AskQuestionResponseDto({
        success: false,
        answer: errorMessage,
        processingTime: Date.now() - startTime,
      });
    }
  }

  private async saveMessage(
    telegramUserId: string, 
    role: 'user' | 'assistant' | 'system', 
    content: string, 
    metadata?: any
  ): Promise<ChatHistory> {
    const chatMessage = new this.chatHistoryModel({
      telegramUserId,
      role,
      content,
      metadata,
      timestamp: new Date(),
    });

    return await chatMessage.save();
  }

  private buildContext(chunks: any[]): string {
    const contextParts = chunks.map((chunk, index) => 
      `[Source ${index + 1}]:\n${chunk.content}\n`
    );
    
    return contextParts.join('\n');
  }

  private async generateAnswer(question: string, context: string): Promise<string> {
    const promptTemplate = PromptTemplate.fromTemplate(`
You are an AI assistant that answers questions based on the provided context. 
Use only the information from the context to answer the question. 
If the context doesn't contain enough information to answer the question fully, 
say what you can based on the available information and mention what's missing.

Context:
{context}

Question: {question}

Please provide a helpful and accurate answer based on the context above.
Answer:`);

    const chain = promptTemplate.pipe(this.llm).pipe(new StringOutputParser());

    const answer = await chain.invoke({
      context: context,
      question: question,
    });

    return answer.trim();
  }

  async getChatHistory(telegramUserId: string, limit: number = 20): Promise<any[]> {
    try {
      const history = await this.chatHistoryModel
        .find({ telegramUserId })
        .sort({ timestamp: -1 })
        .limit(limit)
        .exec();

      // Return in chronological order (oldest first)
      return history.reverse().map(record => ({
        role: record.role,
        content: record.content,
        timestamp: record.timestamp,
        metadata: record.metadata,
      }));
    } catch (error) {
      this.logger.error('Error getting chat history:', error);
      return [];
    }
  }

  async clearChatHistory(telegramUserId: string): Promise<{ message: string }> {
    try {
      await this.chatHistoryModel.deleteMany({ telegramUserId });
      this.logger.log(`Cleared chat history for user: ${telegramUserId}`);
      return { message: 'Chat history cleared successfully' };
    } catch (error) {
      this.logger.error('Error clearing chat history:', error);
      throw error;
    }
  }

  async getConversationSummary(telegramUserId: string): Promise<{
    totalMessages: number;
    userMessages: number;
    assistantMessages: number;
    lastActivity: Date;
    firstActivity: Date;
  }> {
    try {
      const history = await this.chatHistoryModel.find({ telegramUserId }).sort({ timestamp: 1 });
      
      if (history.length === 0) {
        return {
          totalMessages: 0,
          userMessages: 0,
          assistantMessages: 0,
          lastActivity: new Date(),
          firstActivity: new Date(),
        };
      }

      const userMessages = history.filter(msg => msg.role === 'user').length;
      const assistantMessages = history.filter(msg => msg.role === 'assistant').length;

      return {
        totalMessages: history.length,
        userMessages,
        assistantMessages,
        lastActivity: history[history.length - 1].timestamp,
        firstActivity: history[0].timestamp,
      };
    } catch (error) {
      this.logger.error('Error getting conversation summary:', error);
      throw error;
    }
  }
}