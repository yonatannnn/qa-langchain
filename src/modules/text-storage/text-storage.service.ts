import { Injectable, Logger } from '@nestjs/common';
import { VectorStoreService } from '../vector-store/vector-store.service';
import { UserService } from '../user/user.service';
import { StoreTextDto } from './dto/store-text.dto';
import { StoreTextResponseDto } from './dto/store-text-response.dto';

@Injectable()
export class TextStorageService {
  private readonly logger = new Logger(TextStorageService.name);

  constructor(
    private readonly vectorStoreService: VectorStoreService,
    private readonly userService: UserService,
  ) {}

  async storeText(storeTextDto: StoreTextDto): Promise<StoreTextResponseDto> {
    try {
      const { telegramUserId, telegramUsername, text, source } = storeTextDto;

      this.logger.log(`Storing text for user ${telegramUserId}, length: ${text.length}`);

      // First, ensure user exists
      await this.userService.createOrFindUser({ telegramUserId , telegramUsername });

      // Store text in vector database
      const vectorStoreResponse = await this.vectorStoreService.storeUserText(
        telegramUserId,
        text,
        source
      );

      if (!vectorStoreResponse.success) {
        throw new Error(vectorStoreResponse.message);
      }

      // Get the actual count after storage
      const actualCount = await this.vectorStoreService.getUserChunksCount(telegramUserId);

      return new StoreTextResponseDto({
        success: true,
        message: `Successfully stored text with ${vectorStoreResponse.chunkIds?.length || 0} chunks. Total chunks for user: ${actualCount}`,
        chunkIds: vectorStoreResponse.chunkIds,
        chunksCount: vectorStoreResponse.chunkIds?.length || 0,
        totalUserChunks: actualCount,
      });
    } catch (error) {
      this.logger.error(`Failed to store text for user ${storeTextDto.telegramUserId}:`, error);
      
      return new StoreTextResponseDto({
        success: false,
        message: `Failed to store text: ${error.message}`,
      });
    }
  }

  async getUserTextChunksCount(telegramUserId: string): Promise<number> {
    try {
      return await this.vectorStoreService.getUserChunksCount(telegramUserId);
    } catch (error) {
      this.logger.error(`Failed to get chunk count for user ${telegramUserId}:`, error);
      return 0;
    }
  }

  async getUserStoredTexts(telegramUserId: string): Promise<{ sessions: number; totalChunks: number }> {
    try {
      // Get some sample chunks to analyze sessions
      const sampleChunks = await this.vectorStoreService.searchSimilarTexts(
        telegramUserId,
        'test',
        10
      );

      const uniqueSessions = new Set(
        sampleChunks.map(chunk => chunk.metadata.sessionId)
      );

      const totalChunks = await this.vectorStoreService.getUserChunksCount(telegramUserId);

      return {
        sessions: uniqueSessions.size,
        totalChunks,
      };
    } catch (error) {
      this.logger.error(`Failed to get user stored texts:`, error);
      return { sessions: 0, totalChunks: 0 };
    }
  }
}