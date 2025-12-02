import { Controller, Post, Body, Get, Param, HttpException, HttpStatus } from '@nestjs/common';
import { TextStorageService } from './text-storage.service';
import { StoreTextDto } from './dto/store-text.dto';
import { StoreTextResponseDto } from './dto/store-text-response.dto';

@Controller('text')
export class TextStorageController {
  constructor(private readonly textStorageService: TextStorageService) {}

  @Post('store')
  async storeText(@Body() storeTextDto: StoreTextDto): Promise<StoreTextResponseDto> {
    try {
      const result = await this.textStorageService.storeText(storeTextDto);
      
      if (!result.success) {
        throw new HttpException(result.message, HttpStatus.BAD_REQUEST);
      }

      return result;
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to store text',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get('chunks/count/:telegramUserId')
  async getChunksCount(@Param('telegramUserId') telegramUserId: string): Promise<{ 
    count: number;
    sessions: number;
  }> {
    try {
      const count = await this.textStorageService.getUserTextChunksCount(telegramUserId);
      const userTexts = await this.textStorageService.getUserStoredTexts(telegramUserId);
      
      return { 
        count,
        sessions: userTexts.sessions
      };
    } catch (error) {
      throw new HttpException(
        'Failed to get chunks count',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get('info/:telegramUserId')
  async getUserTextInfo(@Param('telegramUserId') telegramUserId: string) {
    try {
      return await this.textStorageService.getUserStoredTexts(telegramUserId);
    } catch (error) {
      throw new HttpException(
        'Failed to get user text info',
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}