import { Controller, Post, Body, Get, Param, Query, Delete, HttpException, HttpStatus } from '@nestjs/common';
import { ChatService } from './chat.service';
import { AskQuestionDto } from './dto/ask-question.dto';
import { AskQuestionResponseDto } from './dto/ask-question-response.dto';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('ask')
  async askQuestion(@Body() askQuestionDto: AskQuestionDto): Promise<AskQuestionResponseDto> {
    try {
      const result = await this.chatService.askQuestion(askQuestionDto);
      
      if (!result.success) {
        throw new HttpException(result.answer, HttpStatus.BAD_REQUEST);
      }

      return result;
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to process question',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get('history/:telegramUserId')
  async getChatHistory(
    @Param('telegramUserId') telegramUserId: string,
    @Query('limit') limit: number = 20
  ) {
    try {
      const history = await this.chatService.getChatHistory(telegramUserId, limit);
      const summary = await this.chatService.getConversationSummary(telegramUserId);
      
      return { 
        history,
        summary
      };
    } catch (error) {
      throw new HttpException(
        'Failed to get chat history',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Delete('history/:telegramUserId')
  async clearChatHistory(@Param('telegramUserId') telegramUserId: string) {
    try {
      return await this.chatService.clearChatHistory(telegramUserId);
    } catch (error) {
      throw new HttpException(
        'Failed to clear chat history',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get('summary/:telegramUserId')
  async getConversationSummary(@Param('telegramUserId') telegramUserId: string) {
    try {
      const summary = await this.chatService.getConversationSummary(telegramUserId);
      return { summary };
    } catch (error) {
      throw new HttpException(
        'Failed to get conversation summary',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get('status/:telegramUserId')
  async getChatStatus(@Param('telegramUserId') telegramUserId: string) {
    try {
      const summary = await this.chatService.getConversationSummary(telegramUserId);
      const recentHistory = await this.chatService.getChatHistory(telegramUserId, 1);
      
      return { 
        status: summary.totalMessages > 0 ? 'active' : 'inactive',
        userId: telegramUserId,
        lastMessage: recentHistory[0] || null,
        summary
      };
    } catch (error) {
      throw new HttpException(
        'Failed to get chat status',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}