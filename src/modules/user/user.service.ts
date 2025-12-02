import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from './schemas/user.schema';
import { CreateUserDto } from './dto/create-user.dto';
import { VectorStoreService } from '../../modules/vector-store/vector-store.service';

@Injectable()
export class UserService {
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    private vectorStoreService: VectorStoreService,
  ) {}

  async createOrFindUser(createUserDto: CreateUserDto): Promise<User> {
    let user = await this.userModel.findOne({
      telegramUserId: createUserDto.telegramUserId,
    });

    if (!user) {
      user = await this.userModel.create(createUserDto);
    }

    return user;
  }

  async findByTelegramUserId(telegramUserId: string): Promise<User> {
    const user = await this.userModel.findOne({ telegramUserId });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async resetUserData(telegramUserId: string): Promise<{ message: string }> {
    const user = await this.findByTelegramUserId(telegramUserId);
    
    // Reset vector store data
    await this.vectorStoreService.resetUserVectors(telegramUserId);
    
    return { message: 'User data reset successfully' };
  }

  async deleteUser(telegramUserId: string): Promise<{ message: string }> {
    await this.vectorStoreService.resetUserVectors(telegramUserId);
    await this.userModel.deleteOne({ telegramUserId });
    
    return { message: 'User deleted successfully' };
  }

  // New method to check if user has stored data
  async getUserStats(telegramUserId: string): Promise<{ hasData: boolean }> {
    try {
      // Search for any vectors for this user
      const results = await this.vectorStoreService.searchSimilarTexts(
        telegramUserId,
        'test query',
        1
      );
      
      return { hasData: results.length > 0 };
    } catch (error) {
      return { hasData: false };
    }
  }
}